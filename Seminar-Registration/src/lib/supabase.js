import { createClient } from "@supabase/supabase-js";
import { normalizeSignupEmail } from "./signup-email";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key) : null;

function client() {
  if (!supabase) {
    throw new Error("Account services are not configured yet. Please try again later.");
  }
  return supabase;
}

export async function signUp({ email, password, role, ...profile }) {
  const signupEmail = normalizeSignupEmail(email);
  if (!["attendee", "organizer"].includes(role)) {
    throw new Error("Choose an attendee or organizer account.");
  }
  const { data, error } = await client().auth.signUp({
    email: signupEmail,
    password,
    options: {
      data: { ...profile, role },
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw error;
  return data;
}

export async function signIn({ email, password, role }) {
  const connection = client();
  const { data, error } = await connection.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  const { data: profile, error: profileError } = await connection
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single();
  if (profileError || !profile || profile.is_active === false || profile.role !== role) {
    await connection.auth.signOut({ scope: "local" });
    throw new Error(profile?.is_active === false ? "Your Event-O app access is suspended. Please contact the Event-O team." : profileError || !profile
      ? "Your account profile could not be loaded. Please contact support."
      : ["attendee", "organizer", "admin"].includes(profile.role)
        ? `This account is registered as ${profile.role === "organizer" ? "an Organizer" : profile.role === "admin" ? "an Admin" : "an Attendee"}. Select that account type to log in.`
        : "Your account has an unrecognized role. Please contact support.");
  }
  return data;
}
