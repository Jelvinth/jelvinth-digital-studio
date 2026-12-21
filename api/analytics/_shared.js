"use strict";

const crypto = require("crypto");

const ACCESS_COOKIE_NAME = "jds_sb_access";
const DEFAULT_SESSION_TTL = 3600; // 1 hour fallback if expires_in absent
const rateLimitStore = new Map();

const BOT_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|bingpreview|facebookexternalhit|linkedinbot|twitterbot|whatsapp|telegrambot|slackbot|discordbot|headlesschrome|phantomjs|puppeteer|playwright|lighthouse|pagespeed|uptime|pingdom|curl|wget|python-requests|go-http-client|axios|java\//i;

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) return null;
  return { url, key };
}

function buildServiceHeaders(key, extra) {
  const headers = {
    apikey: key,
    "Content-Type": "application/json",
    ...(extra || {})
  };
  // Legacy service_role JWTs require Authorization: Bearer; new sb_secret_* keys use apikey only.
  if (key.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function getSupabaseAuthConfig() {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
  const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || "";
  if (!url || !publishableKey) return null;
  return { url, publishableKey };
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader || typeof cookieHeader !== "string") return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch (_) {
      out[key] = val;
    }
  }
  return out;
}

function isSecureRequest(req) {
  const proto = String((req.headers && req.headers["x-forwarded-proto"]) || "").toLowerCase();
  if (proto === "https") return true;
  const host = String((req.headers && req.headers.host) || "").toLowerCase();
  return !host.startsWith("localhost") && !host.startsWith("127.0.0.1");
}

function buildAccessCookie(token, maxAge, secure) {
  const attrs = [
    `${ACCESS_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`
  ];
  if (secure) attrs.push("Secure");
  return attrs.join("; ");
}

function extractAccessToken(req) {
  const authHeader = String((req.headers && req.headers.authorization) || "");
  if (authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers && req.headers.cookie);
  return cookies[ACCESS_COOKIE_NAME] || "";
}

/**
 * Authorization check: NEVER uses user_metadata (user-editable).
 * Grants admin access only if app_metadata.role === "admin"
 * OR the verified user email matches ANALYTICS_ADMIN_EMAIL.
 */
function isAdminUser(user) {
  if (!user || typeof user !== "object") return false;
  const appMeta = user.app_metadata && typeof user.app_metadata === "object" ? user.app_metadata : {};
  if (String(appMeta.role || "").toLowerCase() === "admin") return true;

  const allowEmail = String(process.env.ANALYTICS_ADMIN_EMAIL || "").trim().toLowerCase();
  const userEmail = String(user.email || "").trim().toLowerCase();
  if (allowEmail && userEmail && safeEqual(userEmail, allowEmail)) return true;

  return false;
}

/**
 * Verifies the access token live against Supabase Auth (/auth/v1/user).
 * Checking live catches revoked sessions and deleted users immediately.
 */
async function verifyAdminRequest(req) {
  const authCfg = getSupabaseAuthConfig();
  if (!authCfg) return { ok: false, status: 503, error: "Supabase Auth environment variables are not configured" };

  const token = extractAccessToken(req);
  if (!token) return { ok: false, status: 401, error: "Unauthorized" };

  try {
    const res = await fetch(`${authCfg.url}/auth/v1/user`, {
      method: "GET",
      headers: {
        apikey: authCfg.publishableKey,
        Authorization: `Bearer ${token}`
      }
    });

    if (!res.ok) {
      return { ok: false, status: 401, error: "Session expired or invalid" };
    }

    const user = await res.json();
    if (!isAdminUser(user)) {
      return { ok: false, status: 403, error: "Forbidden: account is not authorized as studio admin" };
    }

    return { ok: true, status: 200, user, token };
  } catch (_) {
    return { ok: false, status: 502, error: "Auth service unavailable" };
  }
}

function isBotOrPrefetch(req) {
  const headers = req.headers || {};
  const ua = String(headers["user-agent"] || "");
  if (!ua || BOT_PATTERN.test(ua)) return true;
  const purpose = String(headers["purpose"] || headers["sec-purpose"] || headers["x-purpose"] || "").toLowerCase();
  if (purpose.includes("prefetch") || purpose.includes("preview") || purpose.includes("prerender")) return true;
  if (headers["x-moz"] === "prefetch") return true;
  return false;
}

function getClientIp(req) {
  const headers = req.headers || {};
  const forwarded = String(headers["x-forwarded-for"] || "");
  if (forwarded) return forwarded.split(",")[0].trim();
  return String(headers["x-real-ip"] || (req.socket && req.socket.remoteAddress) || "unknown");
}

function isLocalhostRequest(req) {
  const host = String((req.headers && req.headers.host) || "").toLowerCase();
  return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
}

function computeVisitorHash(req) {
  const salt = process.env.ANALYTICS_HASH_SALT || "";
  if (!salt && !isLocalhostRequest(req)) {
    return null;
  }
  const effectiveSalt = salt || "local-dev-only";
  const day = new Date().toISOString().slice(0, 10); // UTC YYYY-MM-DD (daily rotation)
  const ip = getClientIp(req);
  const ua = String((req.headers && req.headers["user-agent"]) || "");
  return crypto
    .createHash("sha256")
    .update(`${day}|${effectiveSalt}|${ip}|${ua}`)
    .digest("hex");
}

function isAllowedOrigin(req) {
  const headers = req.headers || {};
  const origin = headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const reqHost = String(headers.host || "").toLowerCase();
    return Boolean(reqHost && originHost === reqHost);
  } catch (_) {
    return false;
  }
}

function checkRateLimit(req, bucket, maxRequests, windowMs) {
  const now = Date.now();
  const key = `${bucket}:${getClientIp(req)}`;
  if (rateLimitStore.size > 5000) {
    for (const [k, entry] of rateLimitStore.entries()) {
      if (entry.resetAt <= now) rateLimitStore.delete(k);
    }
  }
  const current = rateLimitStore.get(key);
  if (!current || current.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (current.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)) };
  }
  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function parseUserAgent(uaRaw) {
  const ua = String(uaRaw || "");

  let deviceType = "desktop";
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) {
    deviceType = "tablet";
  } else if (/mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)) {
    deviceType = "mobile";
  }

  let browser = "Other";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/samsungbrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/windows/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/cros/i.test(ua)) os = "ChromeOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return { deviceType, browser, os };
}

function sanitizeString(value, maxLen) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, maxLen);
  return trimmed.length ? trimmed : null;
}

function normalizePath(rawPath) {
  if (typeof rawPath !== "string") return "/";
  const clean = rawPath.split("?")[0].trim();
  if (!clean.startsWith("/")) return "/";
  if (clean.startsWith("/admin") || clean.startsWith("/api/")) return null;
  return clean.slice(0, 200) || "/";
}

function normalizeReferrer(rawRef, currentHost) {
  if (!rawRef || typeof rawRef !== "string") return null;
  try {
    const u = new URL(rawRef);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();
    const selfHost = String(currentHost || "").split(":")[0].replace(/^www\./i, "").toLowerCase();
    if (!host || (selfHost && host === selfHost)) return null;
    return host.slice(0, 120);
  } catch (_) {
    return null;
  }
}

function decodeGeoHeader(val) {
  if (!val || typeof val !== "string") return null;
  try {
    const decoded = decodeURIComponent(val).trim();
    return decoded ? decoded.slice(0, 80) : null;
  } catch (_) {
    return val.trim().slice(0, 80) || null;
  }
}

async function readJsonBody(req, maxBytes) {
  const limit = maxBytes || 4096;
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > limit) throw new Error("PAYLOAD_TOO_LARGE");
    return req.body ? JSON.parse(req.body) : {};
  }
  return new Promise((resolve, reject) => {
    let raw = "";
    let byteLen = 0;
    req.on("data", chunk => {
      byteLen += Buffer.byteLength(chunk, "utf8");
      if (byteLen > limit) {
        reject(new Error("PAYLOAD_TOO_LARGE"));
        if (typeof req.destroy === "function") req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (_) {
        reject(new Error("INVALID_JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

module.exports = {
  DEFAULT_SESSION_TTL,
  getSupabaseConfig,
  buildServiceHeaders,
  getSupabaseAuthConfig,
  isSecureRequest,
  buildAccessCookie,
  extractAccessToken,
  isAdminUser,
  verifyAdminRequest,
  isBotOrPrefetch,
  isLocalhostRequest,
  isAllowedOrigin,
  checkRateLimit,
  computeVisitorHash,
  parseUserAgent,
  sanitizeString,
  normalizePath,
  normalizeReferrer,
  decodeGeoHeader,
  readJsonBody,
  sendJson
};
