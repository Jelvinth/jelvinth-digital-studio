"use strict";

const {
  getSupabaseConfig,
  buildServiceHeaders,
  verifyAdminRequest,
  readJsonBody,
  sendJson
} = require("./_shared");

const ALLOWED_STATUSES = new Set(["new", "contacted", "closed"]);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

module.exports = async function handler(req, res) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return sendJson(res, auth.status, { error: auth.error });
  }

  const supabase = getSupabaseConfig();
  if (!supabase) {
    return sendJson(res, 503, { error: "Supabase database environment variables are not configured" });
  }

  if (req.method === "GET") {
    try {
      const response = await fetch(
        `${supabase.url}/rest/v1/studio_enquiries?select=id,created_at,full_name,email,company,country,project_type,budget,timeline,description,status&order=created_at.desc&limit=100`,
        {
          method: "GET",
          headers: buildServiceHeaders(supabase.key)
        }
      );

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        const detail = errBody.code || errBody.message || `HTTP ${response.status}`;
        return sendJson(res, 502, { error: `Failed to load enquiries (${detail})` });
      }

      const enquiries = await response.json();
      return sendJson(res, 200, { enquiries: Array.isArray(enquiries) ? enquiries : [] });
    } catch (_) {
      return sendJson(res, 502, { error: "Unable to load enquiries right now" });
    }
  }

  if (req.method === "PATCH") {
    let body;
    try {
      body = await readJsonBody(req, 1024);
    } catch (_) {
      return sendJson(res, 400, { error: "Invalid request payload" });
    }

    const id = typeof body.id === "string" ? body.id.trim() : "";
    const status = typeof body.status === "string" ? body.status.trim().toLowerCase() : "";

    if (!UUID_PATTERN.test(id)) {
      return sendJson(res, 400, { error: "Invalid enquiry ID" });
    }
    if (!ALLOWED_STATUSES.has(status)) {
      return sendJson(res, 400, { error: "Invalid status value" });
    }

    try {
      const response = await fetch(
        `${supabase.url}/rest/v1/studio_enquiries?id=eq.${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: buildServiceHeaders(supabase.key, { Prefer: "return=representation" }),
          body: JSON.stringify({ status })
        }
      );

      if (!response.ok) {
        return sendJson(res, 502, { error: "Failed to update enquiry status" });
      }

      const updated = await response.json();
      return sendJson(res, 200, { ok: true, enquiry: Array.isArray(updated) ? updated[0] : null });
    } catch (_) {
      return sendJson(res, 502, { error: "Unable to update enquiry right now" });
    }
  }

  res.setHeader("Allow", "GET, PATCH");
  return sendJson(res, 405, { error: "Method not allowed" });
};
