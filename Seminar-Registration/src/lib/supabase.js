import { createClient } from "@supabase/supabase-js";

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
  if (!["attendee", "organizer"].includes(role)) {
    throw new Error("Choose an attendee or organizer account.");
  }
  const { data, error } = await client().auth.signUp({
    email: email.trim(),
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
    .select("role")
    .eq("id", data.user.id)
    .single();
  if (profileError || profile.role !== role) {
    await connection.auth.signOut({ scope: "local" });
    throw new Error(profileError
      ? "Your account profile could not be loaded. Please contact support."
      : "Choose the account type associated with your account.");
  }
  return data;
}
