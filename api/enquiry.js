"use strict";

const {
  getSupabaseConfig,
  buildServiceHeaders,
  isAllowedOrigin,
  checkRateLimit,
  sanitizeString,
  readJsonBody,
  sendJson
} = require("./analytics/_shared");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const ALLOWED_PROJECT_TYPES = new Set([
  "Business Website",
  "Portfolio Website",
  "Architecture / Interior Website",
  "Landing Page",
  "Brand Identity & Creative Direction",
  "Interactive / 3D Experience",
  "Other"
]);

const ALLOWED_TIMELINES = new Set([
  "As soon as possible",
  "Within 1 month",
  "1–2 months",
  "2–3 months",
  "Flexible / Exploring"
]);

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed" });
  }

  if (!isAllowedOrigin(req)) {
    return sendJson(res, 403, { error: "Forbidden origin." });
  }

  const rl = checkRateLimit(req, "enquiry", 5, 10 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader("Retry-After", String(rl.retryAfterSec));
    return sendJson(res, 429, { error: "Too many enquiries sent. Please try again later or message us on WhatsApp." });
  }

  let body;
  try {
    body = await readJsonBody(req, 8192);
  } catch (err) {
    return sendJson(res, err.message === "PAYLOAD_TOO_LARGE" ? 413 : 400, {
      error: "Invalid request payload."
    });
  }

  // Honeypot spam trap — silently succeed for bots
  if (typeof body.website_url === "string" && body.website_url.trim().length > 0) {
    return sendJson(res, 200, { ok: true });
  }

  const full_name = sanitizeString(body.full_name, 100);
  const email = sanitizeString(body.email, 160);
  const company = sanitizeString(body.company, 120);
  const country = sanitizeString(body.country, 80);
  const project_type = sanitizeString(body.project_type, 80);
  const budget = sanitizeString(body.budget, 60);
  const timeline = sanitizeString(body.timeline, 60);
  const description = sanitizeString(body.description, 2000);
  const consent = body.consent === true;

  if (!consent) {
    return sendJson(res, 400, { error: "Please accept the Privacy Policy before submitting." });
  }
  if (!full_name || full_name.length < 2) {
    return sendJson(res, 400, { error: "Please enter your full name." });
  }
  if (!email || !EMAIL_PATTERN.test(email)) {
    return sendJson(res, 400, { error: "Please enter a valid business email address." });
  }
  if (!country) {
    return sendJson(res, 400, { error: "Please select or enter your country." });
  }
  if (!project_type || !ALLOWED_PROJECT_TYPES.has(project_type)) {
    return sendJson(res, 400, { error: "Please select a valid project type." });
  }
  if (!budget) {
    return sendJson(res, 400, { error: "Please select an estimated budget." });
  }
  if (!timeline || !ALLOWED_TIMELINES.has(timeline)) {
    return sendJson(res, 400, { error: "Please select an expected timeline." });
  }
  if (!description || description.length < 15) {
    return sendJson(res, 400, { error: "Please share a brief description of your project (at least 15 characters)." });
  }

  const supabase = getSupabaseConfig();
  if (!supabase) {
    return sendJson(res, 503, {
      error: "Enquiry storage is not configured yet. Please email jelvinthlakshmanan99@gmail.com or message us on WhatsApp."
    });
  }

  try {
    const response = await fetch(`${supabase.url}/rest/v1/studio_enquiries`, {
      method: "POST",
      headers: buildServiceHeaders(supabase.key, { Prefer: "return=minimal" }),
      body: JSON.stringify({
        full_name,
        email,
        company,
        country,
        project_type,
        budget,
        timeline,
        description
      })
    });

    if (!response.ok) {
      return sendJson(res, 502, {
        error: "Could not save enquiry right now. Please email jelvinthlakshmanan99@gmail.com directly."
      });
    }

    // Optional instant email notification via Resend (best-effort, never fails submission)
    const resendKey = process.env.RESEND_API_KEY || "";
    const notifyTo = process.env.ENQUIRY_NOTIFY_EMAIL || process.env.ANALYTICS_ADMIN_EMAIL || "";
    const fromAddr = process.env.ENQUIRY_FROM_EMAIL || "Jelvinth Studio <onboarding@resend.dev>";
    if (resendKey && notifyTo) {
      const lines = [
        `New project enquiry received on Jelvinth Digital Studio:`,
        ``,
        `Name: ${full_name}`,
        `Email: ${email}`,
        company ? `Company / Brand: ${company}` : null,
        `Country: ${country}`,
        `Project Type: ${project_type}`,
        `Estimated Budget: ${budget}`,
        `Timeline: ${timeline}`,
        ``,
        `Project Description:`,
        description,
        ``,
        `View in dashboard: https://jelvinth-digital-studio.vercel.app/admin/analytics`
      ].filter(line => line !== null);

      try {
        await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from: fromAddr,
            to: [notifyTo],
            reply_to: email,
            subject: `New Enquiry: ${project_type} — ${full_name}`,
            text: lines.join("\n")
          })
        });
      } catch (_) {
        // Ignore email errors so the saved enquiry still succeeds
      }
    }

    return sendJson(res, 201, {
      ok: true,
      message: "Thank you. Your project enquiry has been received—we'll respond within 1–2 business days."
    });
  } catch (_) {
    return sendJson(res, 502, {
      error: "Unable to submit enquiry right now. Please email jelvinthlakshmanan99@gmail.com directly."
    });
  }
};
