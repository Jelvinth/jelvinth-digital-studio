"use strict";

const { getSupabaseConfig, buildServiceHeaders, verifyAdminRequest, sendJson } = require("./_shared");

function getDateWindow(rangeKey) {
  const now = new Date();
  const end = now.toISOString();
  const msDay = 86400000;

  if (rangeKey === "today") {
    const startUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const prevStart = new Date(startUtc.getTime() - msDay);
    return {
      range: "today",
      p_start: startUtc.toISOString(),
      p_end: end,
      p_prev_start: prevStart.toISOString(),
      p_prev_end: startUtc.toISOString()
    };
  }

  if (rangeKey === "7d" || rangeKey === "30d" || rangeKey === "90d") {
    const days = rangeKey === "7d" ? 7 : rangeKey === "30d" ? 30 : 90;
    const start = new Date(now.getTime() - days * msDay);
    const prevStart = new Date(start.getTime() - days * msDay);
    return {
      range: rangeKey,
      p_start: start.toISOString(),
      p_end: end,
      p_prev_start: prevStart.toISOString(),
      p_prev_end: start.toISOString()
    };
  }

  return {
    range: "all",
    p_start: "2020-01-01T00:00:00.000Z",
    p_end: end,
    p_prev_start: null,
    p_prev_end: null
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return sendJson(res, auth.status, { error: auth.error });
  }

  const supabase = getSupabaseConfig();
  if (!supabase) {
    return sendJson(res, 503, { error: "Supabase database environment variables are not configured" });
  }

  const reqUrl = new URL(req.url || "/api/analytics/stats", "http://localhost");
  const rangeParam = String(reqUrl.searchParams.get("range") || "30d").toLowerCase();
  const win = getDateWindow(rangeParam);

  try {
    const response = await fetch(`${supabase.url}/rest/v1/rpc/get_analytics_summary`, {
      method: "POST",
      headers: buildServiceHeaders(supabase.key),
      body: JSON.stringify({
        p_start: win.p_start,
        p_end: win.p_end,
        p_prev_start: win.p_prev_start,
        p_prev_end: win.p_prev_end
      })
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      const detail = errBody.code || errBody.message || `HTTP ${response.status}`;
      console.error("Analytics summary RPC error:", detail);
      return sendJson(res, 502, { error: "Failed to query analytics summary" });
    }

    const summary = await response.json();
    return sendJson(res, 200, {
      range: win.range,
      window: { start: win.p_start, end: win.p_end },
      ...summary
    });
  } catch (_) {
    return sendJson(res, 502, { error: "Analytics storage unavailable" });
  }
};
