"use strict";

const {
  DEFAULT_SESSION_TTL,
  getSupabaseAuthConfig,
  isSecureRequest,
  buildAccessCookie,
  extractAccessToken,
  isAdminUser,
  verifyAdminRequest,
  isAllowedOrigin,
  checkRateLimit,
  readJsonBody,
  sendJson
} = require("./_shared");

module.exports = async function handler(req, res) {
  const authCfg = getSupabaseAuthConfig();

  if (req.method === "GET") {
    const check = await verifyAdminRequest(req);
    if (!check.ok) {
      return sendJson(res, check.status === 503 ? 503 : 200, {
        authenticated: false,
        error: check.status === 403 || check.status === 503 ? check.error : undefined
      });
    }
    return sendJson(res, 200, {
      authenticated: true,
      user: { email: check.user.email || "" }
    });
  }

  if (req.method === "DELETE") {
    if (!isAllowedOrigin(req)) {
      return sendJson(res, 403, { error: "Forbidden origin" });
    }
    const token = extractAccessToken(req);
    if (authCfg && token) {
      try {
        await fetch(`${authCfg.url}/auth/v1/logout`, {
          method: "POST",
          headers: {
            apikey: authCfg.publishableKey,
            Authorization: `Bearer ${token}`
          }
        });
      } catch (_) {
        // Best-effort server-side session revocation
      }
    }
    res.setHeader("Set-Cookie", buildAccessCookie("", 0, isSecureRequest(req)));
    return sendJson(res, 200, { authenticated: false });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST, DELETE");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  if (!isAllowedOrigin(req)) {
    return sendJson(res, 403, { error: "Forbidden origin" });
  }

  const contentType = String((req.headers && req.headers["content-type"]) || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    return sendJson(res, 415, { error: "Unsupported media type" });
  }

  const rl = checkRateLimit(req, "auth", 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSec));
    return sendJson(res, 429, { error: "Too many login attempts. Please try again later." });
  }

  if (!authCfg) {
    return sendJson(res, 503, {
      error: "SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are not configured on the server"
    });
  }

  let body;
  try {
    body = await readJsonBody(req, 1024);
  } catch (_) {
    return sendJson(res, 400, { error: "Invalid request payload" });
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password || email.length > 254 || password.length > 256 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { error: "Valid email and password are required" });
  }

  try {
    const sbRes = await fetch(`${authCfg.url}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: {
        apikey: authCfg.publishableKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    if (!sbRes.ok) {
      return sendJson(res, 401, { error: "Invalid email or password" });
    }

    const session = await sbRes.json();
    const user = session.user;
    const accessToken = session.access_token;

    if (!accessToken || !user) {
      return sendJson(res, 401, { error: "Authentication failed" });
    }

    if (!isAdminUser(user)) {
      return sendJson(res, 403, {
        error: "Signed in, but this account is not authorized as studio admin."
      });
    }

    const maxAge = Math.max(60, Math.min(Number(session.expires_in) || DEFAULT_SESSION_TTL, 86400));
    res.setHeader("Set-Cookie", buildAccessCookie(accessToken, maxAge, isSecureRequest(req)));

    return sendJson(res, 200, {
      authenticated: true,
      user: { email: user.email || "" }
    });
  } catch (_) {
    return sendJson(res, 502, { error: "Unable to reach Supabase Auth" });
  }
};
