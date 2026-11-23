import { useEffect, useId, useState } from "react";
import { accountName, listAdminAccounts, setAccountActive } from "../lib/admin";
import { formatSeminarDate } from "../lib/seminar-format";
import AdminPagination from "./AdminPagination";
import AdminAccountEditor from "./AdminAccountEditor";
import ModalDialog from "./ModalDialog";

const input = "min-h-11 min-w-0 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-base focus:border-indigo-400 focus:outline-none";
const action = "min-h-11 rounded-lg border border-slate-700 px-3 py-2 text-sm hover:border-indigo-400 disabled:opacity-40";

export default function AdminAccounts({ manage = false }) {
  const uid = useId();
  const [role, setRole] = useState("all");
  const [access, setAccess] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [editing, setEditing] = useState(null);
  const [changingAccess, setChangingAccess] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const key = JSON.stringify([role, access, search, page, version]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      listAdminAccounts({ role, search, access, page }).then(data => { if (active) setResult({ key, data }); })
        .catch(error => { if (active) setResult({ key, error: error.message }); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [key, role, access, search, page]);

  const loading = result?.key !== key;
  const data = !loading ? result?.data : null;
  const saved = message => {
    setEditing(null); setChangingAccess(null); setNotice(message); setPage(1); setVersion(value => value + 1);
  };
  const changeAccess = async () => {
    if (busy) return;
    setBusy(true); setActionError("");
    try {
      const active = !changingAccess.is_active;
      await setAccountActive(changingAccess.id, active);
      saved(active ? "App access has been restored." : "App access has been suspended. Events and bookings are retained.");
    } catch (error) { setActionError(error.message); }
    finally { setBusy(false); }
  };

  return <section aria-labelledby={`${uid}-heading`}>
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4"><div><p className="mb-3 text-sm uppercase tracking-[0.18em] text-indigo-400">Registered users and event organizers</p><h1 id={`${uid}-heading`} className="text-3xl font-bold sm:text-4xl">{manage ? "Manage accounts" : "Database"}</h1><p className="mt-4 max-w-2xl leading-7 text-slate-400">{manage ? "Update profile details or manage an account’s access to Event-O." : "Browse the account directory, search for a person or organization, and review registration details."}</p></div><button disabled={loading} onClick={() => setVersion(value => value + 1)} className={action}>Refresh directory</button></div>
    {data && <dl className="mb-7 grid gap-3 sm:grid-cols-3">{[["Registered users",data.counts.attendees],["Event organizers",data.counts.organizers],["Suspended accounts",data.counts.suspended]].map(([label,count]) => <div key={label} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5"><dt className="text-sm text-slate-400">{label}</dt><dd className="mt-2 text-3xl font-semibold">{count}</dd></div>)}</dl>}
    <div className="mb-6 grid gap-3 lg:grid-cols-[1fr_12rem_12rem]">
      <label htmlFor={`${uid}-search`} className="sr-only">Search accounts</label><input id={`${uid}-search`} value={search} maxLength={100} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Search by name, email, or organization" className={input} />
      <label htmlFor={`${uid}-role`} className="sr-only">Account type</label><select id={`${uid}-role`} value={role} onChange={event => { setRole(event.target.value); setPage(1); }} className={input}><option value="all">All account types</option><option value="attendee">Registered users</option><option value="organizer">Event organizers</option></select>
      <label htmlFor={`${uid}-access`} className="sr-only">App access</label><select id={`${uid}-access`} value={access} onChange={event => { setAccess(event.target.value); setPage(1); }} className={input}><option value="all">All access states</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
    </div>
    {notice && <p role="status" className="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">{notice}</p>}
    {loading ? <p role="status" className="py-14 text-center text-slate-400">Loading accounts…</p> : result?.error ? <p role="alert" className="rounded-xl border border-rose-500/30 p-5 text-rose-300">{result.error}</p> : data && <>
      {!data.rows.length ? <div className="rounded-2xl border border-dashed border-slate-700 p-10 text-center text-slate-400">No accounts match these filters.</div> : <div className="overflow-x-auto rounded-2xl border border-slate-800" tabIndex={0} role="region" aria-label="Scrollable account directory"><table className="w-full min-w-[780px] text-left text-sm"><caption className="sr-only">Registered users and event organizers</caption><thead className="bg-slate-800/60 text-slate-300"><tr>{["Name / organization","Email","Account type","Access","Actions"].map(label => <th key={label} scope="col" className="px-4 py-4 font-medium">{label}</th>)}</tr></thead><tbody>{data.rows.map(account => <tr key={account.id} className="border-t border-slate-800 bg-slate-900/30"><td className="max-w-60 break-words px-4 py-4 font-medium">{accountName(account)}{account.role === "organizer" && <span className="mt-1 block text-xs font-normal text-slate-500">{account.representative_name}</span>}</td><td className="max-w-60 break-all px-4 py-4 text-slate-300">{account.email}<span className="mt-1 block text-xs text-slate-500">{account.email_confirmed ? "Email confirmed" : "Email unconfirmed"}</span></td><td className="px-4 py-4 text-slate-400">{account.role === "attendee" ? "Registered user" : "Event organizer"}</td><td className="px-4 py-4"><span className={account.is_active ? "text-emerald-300" : "text-rose-300"}>{account.is_active ? "Active" : "Suspended"}</span></td><td className="px-4 py-3"><div className="flex flex-wrap gap-2"><button onClick={() => setViewing(account)} className={action}>View account</button>{manage && <><button onClick={() => setEditing(account)} className={action}>Edit profile</button><button onClick={() => { setActionError(""); setChangingAccess(account); }} className={`${action} ${account.is_active ? "text-rose-300" : "text-emerald-300"}`}>{account.is_active ? "Suspend access" : "Restore access"}</button></>}</div></td></tr>)}</tbody></table></div>}
      <AdminPagination page={page} total={data.total} onPage={setPage} />
    </>}
    {viewing && <ModalDialog title="Account details" onClose={() => setViewing(null)} narrow><dl className="space-y-4">{[["Name / organization",accountName(viewing)],["Email",viewing.email],["Account type",viewing.role === "attendee" ? "Registered user" : "Event organizer"],["App access",viewing.is_active ? "Active" : "Suspended"],[viewing.role === "organizer" ? "Representative" : "Employment status",viewing.role === "organizer" ? viewing.representative_name : viewing.status],["Registered",formatSeminarDate(viewing.created_at) + " (UTC+8)"],["User ID",viewing.id]].map(([label,value]) => <div key={label}><dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm text-slate-200">{value || "Not provided"}</dd></div>)}</dl></ModalDialog>}
    {editing && <AdminAccountEditor account={editing} onClose={() => setEditing(null)} onSaved={saved} />}
    {changingAccess && <ModalDialog title={changingAccess.is_active ? "Suspend app access?" : "Restore app access?"} onClose={() => setChangingAccess(null)} busy={busy} narrow><p className="font-medium">{accountName(changingAccess)}</p><p className="mt-2 break-all text-sm text-slate-400">{changingAccess.email}</p><p className="mt-5 text-sm leading-7 text-slate-300">{changingAccess.is_active ? "This account will no longer be able to use the Event-O dashboards or change app data. Its events and bookings will be kept. This does not delete the login account or cancel its events." : "This account will be able to use its Event-O dashboard again. Existing events and bookings will be available."}</p>{actionError && <p role="alert" className="mt-4 text-sm text-rose-300">{actionError}</p>}<div className="mt-7 flex flex-wrap justify-end gap-3"><button onClick={() => setChangingAccess(null)} disabled={busy} className={action}>Cancel</button><button onClick={changeAccess} disabled={busy} className={`min-h-11 rounded-lg px-4 py-2 text-sm disabled:opacity-50 ${changingAccess.is_active ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-700 hover:bg-emerald-600"}`}>{busy ? "Updating…" : changingAccess.is_active ? "Confirm suspension" : "Restore access"}</button></div></ModalDialog>}
  </section>;
}
