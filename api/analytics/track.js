"use strict";

const {
  getSupabaseConfig,
  isBotOrPrefetch,
  isLocalhostRequest,
  computeVisitorHash,
  parseUserAgent,
  sanitizeString,
  normalizePath,
  normalizeReferrer,
  decodeGeoHeader,
  readJsonBody,
  sendJson
} = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const allowLocalhost = String(process.env.ANALYTICS_ALLOW_LOCALHOST || "").toLowerCase() === "true";
  if (isLocalhostRequest(req) && !allowLocalhost) {
    res.statusCode = 204;
    return res.end();
  }

  if (isBotOrPrefetch(req)) {
    res.statusCode = 204;
    return res.end();
  }

  const supabase = getSupabaseConfig();
  if (!supabase) {
    res.statusCode = 204;
    return res.end();
  }

  let body;
  try {
    body = await readJsonBody(req, 4096);
  } catch (err) {
    return sendJson(res, err.message === "PAYLOAD_TOO_LARGE" ? 413 : 400, { error: "Invalid request payload" });
  }

  const path = normalizePath(body.path);
  if (!path) {
    res.statusCode = 204;
    return res.end();
  }

  const headers = req.headers || {};
  const referrer = normalizeReferrer(body.referrer, headers.host);
  const utm_source = sanitizeString(body.utm_source, 80);
  const utm_medium = sanitizeString(body.utm_medium, 80);
  const utm_campaign = sanitizeString(body.utm_campaign, 120);
  const { deviceType, browser, os } = parseUserAgent(headers["user-agent"]);
  const country = decodeGeoHeader(headers["x-vercel-ip-country"]);
  const city = decodeGeoHeader(headers["x-vercel-ip-city"]);
  const visitor_hash = computeVisitorHash(req);

  const row = {
    path,
    referrer,
    utm_source,
    utm_medium,
    utm_campaign,
    device_type: deviceType,
    browser,
    os,
    country,
    city,
    visitor_hash
  };

  try {
    const response = await fetch(`${supabase.url}/rest/v1/analytics_pageviews`, {
      method: "POST",
      headers: {
        apikey: supabase.key,
        Authorization: `Bearer ${supabase.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify(row)
    });

    if (!response.ok) {
      return sendJson(res, 502, { error: "Storage write failed" });
    }

    res.statusCode = 204;
    res.setHeader("Cache-Control", "no-store");
    return res.end();
  } catch (_) {
    return sendJson(res, 502, { error: "Storage unavailable" });
  }
};
