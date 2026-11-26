import { createClient } from "npm:@supabase/supabase-js@2.119.2";
import QRCode from "npm:qrcode@1.5.4";
import nodemailer from "npm:nodemailer@10.6.1";

const url = Deno.env.get("SUPABASE_URL") ?? "";
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const gmailUser = (Deno.env.get("GMAIL_USER") ?? "").trim().toLowerCase();
const gmailPassword = (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").replace(/\s/g, "");
const gmailConfigured = /^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/i.test(gmailUser) && /^[a-z0-9]{16}$/i.test(gmailPassword);
const webhookKey = Deno.env.get("REGISTRATION_WEBHOOK_SECRET") ?? "";
let origin = "";
try {
  const app = new URL((Deno.env.get("APP_ORIGIN") ?? "").trim());
  if (app.pathname === "/" && !app.search && !app.hash && (app.protocol === "https:" ||
    (app.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(app.hostname)))) origin = app.origin;
} catch { /* Missing configuration fails closed. */ }
const client = url && serviceKey ? createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const escape = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const date = (value: string) => new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "full", timeStyle: "short" }).format(new Date(value));

async function sameSecret(candidate: string) {
  if (webhookKey.length < 32 || !candidate || candidate.length > 256) return false;
  const hashes = await Promise.all([candidate, webhookKey].map(text => crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
  const a = new Uint8Array(hashes[0]), b = new Uint8Array(hashes[1]);
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

Deno.serve(async request => {
  const headers = { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store", "Vary": "Origin" };
  const respond = (status: number, body: Record<string, unknown>) => Response.json(body, { status, headers });
  if (request.headers.has("origin") && request.headers.get("origin") !== origin) return respond(403, { message: "This site is not allowed." });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return respond(405, { message: "Method not allowed." });
  if (!client || !origin || !gmailConfigured) return respond(503, { message: "Gmail confirmation email is not configured yet. The project owner must set GMAIL_USER and GMAIL_APP_PASSWORD in Edge Function Secrets. Your registration and QR remain available." });
  let claimed: { job_id: string; lease_token: string } | null = null;
  let accepted = false;
  let smtpStarted = false;
  let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
  try {
    const webhook = await sameSecret(request.headers.get("x-registration-webhook-secret") ?? "");
    let userId: string | null = null;
    if (!webhook) {
      const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
      if (!token) return respond(401, { message: "Please log in to send your confirmation." });
      const { data, error } = await client.auth.getUser(token);
      if (error || !data.user) return respond(401, { message: "Please log in again." });
      userId = data.user.id;
    }
    // Requests contain identifiers only. Bound the stream even without a length header.
    const reader = request.body?.getReader();
    if (!reader) return respond(400, { message: "Registration required." });
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      size += value.length; if (size > 32768) { await reader.cancel(); return respond(413, { message: "Request is too large." }); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    let body;
    try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { return respond(400, { message: "Invalid request." }); }
    let args;
    if (webhook) {
      if (body?.type !== "INSERT" || body?.schema !== "public" || body?.table !== "registration_email_jobs" || !uuid.test(body?.record?.id ?? "")) return respond(400, { message: "Invalid registration webhook." });
      args = { p_job_id: body.record.id };
    } else {
      if (!uuid.test(body?.event_id ?? "")) return respond(400, { message: "Choose a valid event." });
      args = { p_event_id: body.event_id, p_user_id: userId };
    }
    const { data: job, error: claimError } = await client.rpc("claim_registration_email", args);
    if (claimError) return respond(503, { message: "Email services need the registration-confirmations.sql database update. Your booking is still saved." });
    if (job?.status === "unavailable") return respond(409, { message: "No active, eligible registration was found. Check your booking and verified email." });
    if (job?.status === "review_required") return respond(409, { message: "A previous email send could not be confirmed. Ask the site administrator to check Gmail Sent before retrying. Your booking and QR are still available." });
    if (["already_sent", "pending"].includes(job?.status)) return respond(200, { status: job.status });
    if (job?.status !== "send") throw new Error("Invalid email job");
    claimed = { job_id: job.job_id, lease_token: job.lease_token };
    const p = job.payload;
    const code = `event-o:attendance:${p.event_id}:${p.ticket_token}`;
    const png = await QRCode.toBuffer(code, { type: "png", width: 400, margin: 4, errorCorrectionLevel: "M" });
    const details = `Hello ${p.name || "attendee"},\n\nYour registration for ${p.title} is confirmed.\nStarts: ${date(p.starts_at)} (Philippine time)\nEnds: ${date(p.ends_at)} (Philippine time)\nVenue: ${p.location}\n\nShow the attached personal QR code to the organizer at check-in. Keep it private. Cancellation invalidates this ticket. You can also find it in My registrations at ${origin}.\n\nYour QR does not mark attendance until the organizer scans it.`;
    const html = `<div style="font-family:Arial,sans-serif;color:#0f172a;max-width:600px;margin:auto"><h1>Registration confirmed</h1><p>Hello ${escape(p.name || "attendee")},</p><p>Your place at <strong>${escape(p.title)}</strong> is confirmed.</p><p><strong>Starts:</strong> ${escape(date(p.starts_at))}<br><strong>Ends:</strong> ${escape(date(p.ends_at))}<br>Philippine time (UTC+8)</p><p><strong>Venue:</strong> ${escape(p.location)}</p><p>Show this personal QR code to the organizer when you arrive:</p><img src="cid:attendance-qr" width="300" height="300" alt="Your personal attendance QR code" style="max-width:100%;height:auto"><p>The QR image is also attached. If images are blocked, open the attachment or show your QR from <a href="${escape(origin)}/#/attendee/registrations">My registrations</a>.</p><p>Keep your ticket private. Cancellation invalidates it. Attendance is recorded only when the organizer scans your ticket.</p></div>`;
    const { data: ready, error: handoffError } = await client.rpc("begin_registration_email_smtp", { p_job_id: job.job_id, p_lease_token: job.lease_token });
    if (handoffError || ready !== true) throw Object.assign(new Error("Email handoff needs the updated registration-confirmations.sql"), { code: "EMAIL_DATABASE_OUTDATED" });
    transport = nodemailer.createTransport({
      host: "smtp.gmail.com", port: 465, secure: true,
      auth: { user: gmailUser, pass: gmailPassword },
      tls: { servername: "smtp.gmail.com", minVersion: "TLSv1.2" },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
      logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true,
    });
    smtpStarted = true;
    const info = await transport.sendMail({
      from: { name: "Event-O", address: gmailUser }, to: [{ address: p.email }],
      envelope: { from: gmailUser, to: [p.email] },
      messageId: `<registration-${job.job_id}@gmail.com>`,
      subject: `Registration confirmed: ${String(p.title).replace(/[\r\n]/g, " ")}`, html, text: details,
      attachments: [{ filename: "attendance-qr.png", content: png, contentType: "image/png", cid: "attendance-qr" }],
      disableFileAccess: true, disableUrlAccess: true,
    });
    if (!info.accepted?.length) throw Object.assign(new Error("Gmail rejected the recipient"), { responseCode: 550 });
    accepted = true;
    const { data: finished, error: finishError } = await client.rpc("finish_registration_email", { p_job_id: job.job_id, p_lease_token: job.lease_token, p_sent: true });
    if (finishError || !finished) throw new Error("Could not save email result");
    return respond(200, { status: "sent" });
  } catch (reason) {
    // No credentials, recipient addresses, or ticket tokens are logged.
    // SMTP has no provider idempotency key. Ambiguous disconnects stay flagged
    // for owner review, rather than automatically sending a second message.
    const smtpError = reason as { responseCode?: number; code?: string; command?: string };
    const rejected = Number(smtpError?.responseCode) >= 400 || ["EAUTH", "EDNS", "ETLS", "EENVELOPE"].includes(smtpError?.code ?? "") || ["CONN", "EHLO", "HELO", "STARTTLS", "AUTH PLAIN", "AUTH LOGIN", "MAIL FROM", "RCPT TO"].includes(smtpError?.command ?? "");
    if (claimed && !accepted && (!smtpStarted || rejected)) {
      try { await client.rpc("finish_registration_email", { p_job_id: claimed.job_id, p_lease_token: claimed.lease_token, p_sent: false }); }
      catch { /* The lease expires if database access is temporarily unavailable. */ }
    }
    if (smtpError?.code === "EMAIL_DATABASE_OUTDATED") return respond(503, { message: "Gmail email delivery needs a database update. The project owner must run the latest registration-confirmations.sql. Your booking and QR are still available." });
    return respond(503, { message: "Gmail delivery could not be confirmed. Your registration is saved. Use your QR from My registrations. Ask the site administrator to check the Gmail settings and Sent folder before retrying." });
  } finally {
    transport?.close();
  }
});
