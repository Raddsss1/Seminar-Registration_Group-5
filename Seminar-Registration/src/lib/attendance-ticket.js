import { supabase } from "./supabase";

const uuid = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ticketPattern = new RegExp(`^event-o:attendance:(${uuid}):(${uuid})$`, "i");

export function attendanceQr(eventId, token) {
  const code = `event-o:attendance:${eventId}:${token}`;
  if (!ticketPattern.test(code)) throw new Error("Invalid attendance ticket.");
  return code;
}

export function parseAttendanceQr(value, eventId) {
  const match = String(value).trim().match(ticketPattern);
  if (!match) throw new Error("Use a personal attendance QR, not the public event registration QR.");
  if (match[1].toLowerCase() !== eventId.toLowerCase()) throw new Error("This ticket belongs to another event.");
  return match[2].toLowerCase();
}

export async function getMyAttendanceTicket(eventId) {
  const { data, error } = await supabase.rpc("get_my_attendance_ticket", { p_event_id: eventId });
  if (error) throw new Error(error.code === "PGRST202" ? "Attendance tickets are not enabled yet. Ask the project owner to run registration-confirmations.sql." : error.message);
  return data;
}

export async function sendRegistrationEmail(eventId) {
  const { data, error } = await supabase.functions.invoke("registration-confirmation", { body: { event_id: eventId }, timeout: 30000 });
  if (error) {
    let details;
    try { details = await error.context?.json(); } catch { /* Network or CORS error. */ }
    throw new Error(details?.message || "Email delivery could not be confirmed. Your booking and attendance QR are still available.");
  }
  if (!["sent", "already_sent", "pending"].includes(data?.status)) throw new Error("Email delivery could not be confirmed. Your booking is still saved.");
  return data;
}

export async function scanAttendance(eventId, code) {
  const token = parseAttendanceQr(code, eventId);
  const { data, error } = await supabase.rpc("scan_event_attendance", { p_event_id: eventId, p_ticket_token: token });
  if (error) throw new Error(error.message);
  return data;
}
