import { supabase } from "./supabase";
import { normalizeSignupEmail } from "./signup-email";

async function invoke(options) {
  if (!supabase) throw new Error("Account services are not configured yet.");
  const { data, error } = await supabase.functions.invoke("admin-signup", options);
  if (error) {
    let details;
    try { details = await error.context?.json(); } catch { /* Network or non-JSON response. */ }
    throw new Error(details?.message || "We couldn’t reach admin signup. Check your connection or contact the site administrator.");
  }
  return data;
}

export async function getAdminSignupStatus() {
  const data = await invoke({ method: "GET" });
  if (typeof data?.available !== "boolean") throw new Error("Admin signup returned an unexpected response.");
  return data.available;
}

export async function registerAdmin({ adminKey, ...details }) {
  const data = await invoke({ method: "POST", headers: { "x-admin-key": adminKey }, body: { ...details, email: normalizeSignupEmail(details.email) } });
  if (data?.created !== true) throw new Error("Could not confirm signup. Try logging in as Admin before registering again.");
  return data;
}
