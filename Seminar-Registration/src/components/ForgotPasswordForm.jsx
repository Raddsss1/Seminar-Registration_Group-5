import { useId, useState } from "react";
import { requestPasswordReset } from "../lib/supabase";

export default function ForgotPasswordForm({ initialEmail = "", onBack }) {
  const uid = useId();
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try { await requestPasswordReset(email); setSent(true); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <div className="space-y-5">
    <p className="text-sm leading-6 text-slate-300">Enter the email address linked to your attendee, organizer, or admin account. We’ll send you a link to choose a new password.</p>
    {sent ? <div role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/30 p-4 text-sm leading-6 text-emerald-200">If an account exists for that email, a password reset link will be sent. Check your inbox and spam folder. Open the latest link to continue.</div> : <form onSubmit={submit} className="space-y-5">
      <label htmlFor={uid} className="block text-sm text-slate-300">Account email<input id={uid} type="email" autoComplete="email" required maxLength={254} value={email} disabled={busy} onChange={event => setEmail(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-indigo-800 bg-slate-900 px-3 py-2 text-base text-white focus:outline-indigo-400" /></label>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <button disabled={busy} className="min-h-11 w-full rounded-lg bg-indigo-700 px-4 py-2 hover:bg-indigo-600 disabled:opacity-60">{busy ? "Sending…" : "Send reset link"}</button>
    </form>}
    {sent && <button type="button" onClick={() => { setSent(false); setError(""); }} className="min-h-11 text-sm text-indigo-300 hover:text-indigo-200">Use another email</button>}
    {onBack && <button type="button" disabled={busy} onClick={onBack} className="block min-h-11 text-sm text-indigo-300 hover:text-indigo-200 disabled:opacity-60">Back to log in</button>}
  </div>;
}
