import { supabase } from "./supabase";

function unwrap({ data, error }) {
  if (error?.code === "PGRST202") throw new Error("Organizer services are not ready yet. Please contact the Event-O team.");
  if (error) throw new Error(error.message || "Could not complete this request.");
  return data;
}

export async function listOrganizerEvents(userId) {
  const [events, counts] = await Promise.all([
    supabase.from("seminars").select("*").eq("organizer_id", userId).order("starts_at", { ascending: false }),
    supabase.rpc("get_seminar_availability"),
  ]);
  const availability = new Map(unwrap(counts).map(row => [row.seminar_id, Number(row.registered_count)]));
  return unwrap(events).map(event => ({ ...event, registered_count: availability.get(event.id) || 0 }));
}

export async function updateOrganizerEvent(eventId, values) {
  const params = Object.fromEntries(Object.entries(values).map(([key, value]) => [`p_${key}`, value]));
  return unwrap(await supabase.rpc("update_organizer_event", { p_event_id: eventId, ...params }));
}

export async function cancelOrganizerEvent(eventId) {
  return unwrap(await supabase.rpc("cancel_organizer_event", { p_event_id: eventId }));
}

export async function getEventAttendanceReport(eventId) {
  const { data, error } = await supabase.rpc("get_event_attendance_report", { p_event_id: eventId });
  if (error?.code === "PGRST202") throw new Error("Attendance tracking is not enabled yet. Ask the project owner to run event-attendance.sql in Supabase.");
  return unwrap({ data, error });
}

export async function markEventAttendance(eventId, userId, attended) {
  return unwrap(await supabase.rpc("mark_event_attendance", { p_event_id: eventId, p_user_id: userId, p_attended: attended }));
}
