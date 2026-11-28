import { useId, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { resetRecoveredPassword, supabase } from "../lib/supabase";
import { rememberRecovery } from "../lib/password-recovery";
import ForgotPasswordForm from "./ForgotPasswordForm";

export default function ResetPassword() {
  const { user, ready, recoveryUserId } = useAuth();
  const uid = useId();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const valid = user && user.id === recoveryUserId;

  async function submit(event) {
    event.preventDefault();
    if (busy || !valid) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    setError("");
    if (values.get("password") !== values.get("confirm")) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      await resetRecoveredPassword(values.get("password"));
      rememberRecovery(null);
      form.reset();
      setDone(true);
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) setError("Your password was saved. Please log out before signing in with your new password.");
    } catch (err) { setError(err.message || "Could not update your password. Request a new reset link and try again."); }
    finally { setBusy(false); }
  }
  return <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5 text-white"><section className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-9">
    <h1 className="mb-5 text-2xl font-semibold">{done ? "Password updated" : "Reset your password"}</h1>
    {!ready ? <p role="status" className="text-slate-300">Checking your reset link…</p> : done ? <div className="space-y-5"><p role="status" className="leading-7 text-slate-300">Your new password is ready. Return to log in and select your account type.</p>{error && <p role="alert" className="text-sm text-rose-300">{error}</p>}<a href={`${window.location.pathname}#/home`} className="inline-flex min-h-11 items-center rounded-lg bg-indigo-700 px-4 hover:bg-indigo-600">Return to log in</a></div> : valid ? <form onSubmit={submit} className="space-y-5">
      <p className="text-sm leading-6 text-slate-300">Choose a new password for <span className="break-all">{user.email}</span>. Use at least 12 characters.</p>
      <fieldset disabled={busy} className="space-y-5">
        {[["password", "New password"], ["confirm", "Confirm new password"]].map(([name, label]) => <label key={name} htmlFor={`${uid}-${name}`} className="block text-sm text-slate-300">{label}<input id={`${uid}-${name}`} name={name} type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={12} maxLength={72} className="mt-2 min-h-11 w-full rounded-lg border border-indigo-800 bg-slate-950 px-3 py-2 text-base text-white focus:outline-indigo-400" /></label>)}
        <label className="flex min-h-11 items-center gap-3 text-sm text-slate-300"><input type="checkbox" checked={showPassword} onChange={event => setShowPassword(event.target.checked)} />Show passwords</label>
      </fieldset>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <button disabled={busy} className="min-h-11 w-full rounded-lg bg-indigo-700 px-4 hover:bg-indigo-600 disabled:opacity-60">{busy ? "Saving…" : "Save new password"}</button>
    </form> : <div className="space-y-5"><p role="alert" className="text-sm leading-6 text-amber-200">This reset link is missing, expired, or has already been used. Request a new link below.</p><ForgotPasswordForm /><a href={`${window.location.pathname}#/home`} className="inline-flex min-h-11 items-center text-sm text-indigo-300">Back to home</a></div>}
  </section></main>;
}
