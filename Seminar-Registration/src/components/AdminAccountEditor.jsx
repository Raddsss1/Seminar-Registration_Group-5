import { useId, useState } from "react";
import ModalDialog from "./ModalDialog";
import { accountName, updateAdminAccount } from "../lib/admin";

export default function AdminAccountEditor({ account, onClose, onSaved }) {
  const uid = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const organizer = account.role === "organizer";
  const fields = organizer
    ? [["company_name", "Organization name", 100], ["representative_name", "Representative name", 80]]
    : [["first_name", "First name", 50], ["last_name", "Last name", 50]];
  const submit = async event => {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError("");
    try { await updateAdminAccount(account, values); onSaved("Account details have been saved."); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return <ModalDialog title="Edit account profile" onClose={onClose} busy={busy} narrow>
    <p className="mb-2 font-medium">{accountName(account)}</p><p className="mb-6 break-all text-sm text-slate-400">{account.email}</p>
    <form onSubmit={submit} className="space-y-5"><fieldset disabled={busy} className="space-y-5 disabled:opacity-60">
      {fields.map(([name, label, max]) => <label key={name} htmlFor={`${uid}-${name}`} className="block text-sm text-slate-300">{label}<input id={`${uid}-${name}`} name={name} required minLength={2} maxLength={max} defaultValue={account[name] || ""} className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-base focus:border-indigo-400 focus:outline-none" /></label>)}
      {!organizer && <label htmlFor={`${uid}-status`} className="block text-sm text-slate-300">Employment status<select id={`${uid}-status`} name="status" defaultValue={account.status || "Student"} className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3"><option>Student</option><option>Employed</option><option>Unemployed</option></select></label>}
    </fieldset><p className="text-xs leading-6 text-slate-500">The account’s role, email, password, events, and bookings are unchanged.</p>{error && <p role="alert" className="text-sm text-rose-300">{error}</p>}<div className="flex justify-end gap-3"><button type="button" onClick={onClose} disabled={busy} className="min-h-11 rounded-lg border border-slate-700 px-4">Cancel</button><button disabled={busy} className="min-h-11 rounded-lg bg-indigo-600 px-4 hover:bg-indigo-500 disabled:opacity-50">{busy ? "Saving…" : "Save profile"}</button></div></form>
  </ModalDialog>;
}
