import { supabase } from "./supabase";
import { sendRegistrationEmail } from "./attendance-ticket";

function connection() {
  if (!supabase) throw new Error("Seminars are not available yet. Please try again later.");
  return supabase;
}

function unwrap({ data, error }) {
  if (error) {
    if (["42P01", "PGRST202", "PGRST205"].includes(error.code)) {
      throw new Error("Seminar services are not ready yet. Please contact the organizer.");
    }
    throw new Error(error.message || "Could not complete the request. Please try again.");
  }
  return data;
}

export async function listSeminars() {
  const client = connection();
  const [seminarResult, availabilityResult] = await Promise.all([
    client.from("seminars").select("*").order("starts_at", { ascending: true }),
    client.rpc("get_seminar_availability"),
  ]);
  const seminars = unwrap(seminarResult);
  const availability = new Map(unwrap(availabilityResult).map(row => [row.seminar_id, Number(row.registered_count)]));
  return seminars.map(seminar => ({ ...seminar, registered_count: availability.get(seminar.id) ?? 0 }));
}

export async function listMyRegistrations(userId) {
  return unwrap(await connection().from("registrations").select("seminar_id, created_at").eq("user_id", userId));
}

export async function createSeminar(values) {
  const client = connection();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) throw new Error("Please log in to publish a seminar.");
  return unwrap(await client.from("seminars").insert({ ...values, organizer_id: user.id }).select().single());
}

export async function registerForSeminar(seminarId) {
  unwrap(await connection().rpc("register_for_seminar", { p_seminar_id: seminarId }));
  // Email failure must never make a successful booking look like a failure.
  try { return { confirmation: await sendRegistrationEmail(seminarId) }; }
  catch { return { confirmation: { status: "unconfirmed" } }; }
}

export async function cancelRegistration(seminarId) {
  return unwrap(await connection().rpc("cancel_seminar_registration", { p_seminar_id: seminarId }));
}
