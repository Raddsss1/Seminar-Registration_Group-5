import { supabase } from "./supabase";

export async function adminRequest(name, params) {
  const { data, error } = await supabase.rpc(name, params);
  if (error?.code === "PGRST202") throw new Error("Admin services are not configured yet. Please contact the project owner.");
  if (error) throw new Error(error.message || "Could not complete this request. Please try again.");
  return data;
}

export const listAdminAccounts = ({ role, search, access, page }) => adminRequest("admin_list_accounts", { p_role: role, p_search: search, p_access: access, p_page: page, p_page_size: 20 });
export const listAdminEvents = ({ search, filter, page }) => adminRequest("admin_list_events", { p_search: search, p_filter: filter, p_page: page, p_page_size: 20 });

export function updateAdminAccount(account, values) {
  return adminRequest("admin_update_account", account.role === "attendee"
    ? { p_user_id: account.id, p_first_name: values.first_name.trim(), p_last_name: values.last_name.trim(), p_status: values.status }
    : { p_user_id: account.id, p_company_name: values.company_name.trim(), p_representative_name: values.representative_name.trim() });
}

export const setAccountActive = (id, active) => adminRequest("admin_set_account_active", { p_user_id: id, p_active: active });

export function accountName(account) {
  return account.role === "organizer" ? account.company_name || account.representative_name || "Unnamed organizer"
    : [account.first_name, account.last_name].filter(Boolean).join(" ") || "Unnamed user";
}
