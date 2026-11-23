import { supabase } from "./supabase";

export async function saveAttendeeProfile(values) {
  const { data, error } = await supabase.rpc("update_attendee_profile", {
    p_first_name: values.first_name.trim(), p_last_name: values.last_name.trim(), p_status: values.status,
  });
  if (error?.code === "PGRST202") throw new Error("Account editing is not ready yet. Please contact the Event-O team.");
  if (error) throw error;
  return data;
}

export async function saveOrganizerProfile(values) {
  const { data, error } = await supabase.rpc("update_organizer_profile", {
    p_company_name: values.company_name.trim(), p_representative_name: values.representative_name.trim(),
  });
  if (error?.code === "PGRST202") throw new Error("Organizer profile editing is not ready yet. Please contact the Event-O team.");
  if (error) throw error;
  return data;
}

export async function changeEmail(email) {
  const { data, error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: window.location.origin + window.location.pathname });
  if (error) throw error;
  return data.user.email === email.trim()
    ? "Your sign-in email has been updated."
    : "Check your current and new inboxes for the confirmation links. Your sign-in email stays the same until the change is confirmed.";
}

export async function changePassword(currentPassword, password) {
  if (password.length < 8) throw new Error("Use at least 8 characters for your new password.");
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) throw new Error("Please log in again before changing your password.");
  const { error: passwordError } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword });
  if (passwordError) throw new Error("Current password is incorrect.");
  const { error } = await supabase.auth.updateUser({ password, current_password: currentPassword });
  if (error) throw error;
}
