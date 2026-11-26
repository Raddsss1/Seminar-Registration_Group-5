import { useEffect, useRef, useState } from "react";
import { getAdminSignupStatus, registerAdmin } from "../lib/admin-signup";
import LogInModal from "./LogInModal";
import { GMAIL_SIGNUP_MESSAGE, isGmailAddress } from "../lib/signup-email";

const fields = [
  { name: "firstName", label: "First name", placeholder: "Your first name", autoComplete: "given-name", minLength: 2, maxLength: 50 },
  { name: "lastName", label: "Last name", placeholder: "Your last name", autoComplete: "family-name", minLength: 2, maxLength: 50 },
  { name: "email", label: "Admin email", placeholder: "yourname@gmail.com", type: "email", autoComplete: "email", maxLength: 254, help: "Use an unused Gmail address ending in @gmail.com." },
  { name: "password", label: "Password", placeholder: "At least 12 characters", type: "password", autoComplete: "new-password", minLength: 12, maxLength: 72, help: "Choose at least 12 characters. You will use this password to log in." },
  { name: "confirmPassword", label: "Confirm password", placeholder: "Enter your password again", type: "password", autoComplete: "new-password", minLength: 12, maxLength: 72 },
  { name: "adminKey", label: "Admin key", placeholder: "Enter your private admin key", type: "password", autoComplete: "off", minLength: 32, maxLength: 256, help: "Ask the site administrator for the admin signup key. This is separate from your login password." },
];

export default function AdminSignUp() {
  const [state, setState] = useState("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const submitting = useRef(false);
  const alert = useRef(null);

  useEffect(() => {
    let current = true;
    getAdminSignupStatus().then(available => {
      if (current) {
        setState(available ? "open" : "unavailable");
        setError(available ? "" : "Admin signup is unavailable. Contact the site administrator.");
      }
    }).catch(reason => {
      if (current) { setState("unavailable"); setError(reason.message); }
    });
    return () => { current = false; };
  }, [attempt]);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    if (!isGmailAddress(values.email)) { setError(GMAIL_SIGNUP_MESSAGE); return; }
    if (values.password !== values.confirmPassword) { setError("Passwords do not match."); return; }
    if (new TextEncoder().encode(values.password).length > 72) { setError("Your password is too long. Shorten it while keeping at least 12 characters; emoji and accented letters take extra space."); return; }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await registerAdmin({ firstName: values.firstName, lastName: values.lastName, email: values.email, password: values.password, adminKey: values.adminKey });
      form.reset();
      setState("success");
    } catch (reason) {
      setError(reason.message);
    } finally { submitting.current = false; setBusy(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-5 py-12 text-white">
      <section className="w-full max-w-xl rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-9">
        <a href="#/home" className="mb-6 inline-flex min-h-11 items-center text-sm text-indigo-300 hover:text-indigo-200">← Back to home</a>
        <p className="mb-2 text-sm font-medium text-indigo-300">Event-O · Admin signup</p>
        <h1 className="text-3xl font-semibold">Create an admin account</h1>
        {state === "loading" && <p role="status" className="mt-5 text-slate-300">Checking if admin signup is available…</p>}
        {state === "open" && <>
          <p className="my-5 leading-7 text-slate-300">Create an account to manage users and events. A valid admin key is required for every new admin.</p>
          <form onSubmit={submit} className="space-y-5">
            {[{ title: "1. Enter your account details", items: fields.slice(0, 5) }, { title: "2. Enter your admin key", items: fields.slice(5) }].map(group => <fieldset key={group.title} disabled={busy} className="space-y-4 disabled:opacity-60">
              <legend className="mb-3 font-semibold text-white">{group.title}</legend>
              {group.items.map(field => <div key={field.name}>
                <label htmlFor={`setup-${field.name}`} className="mb-2 block text-sm text-slate-300">{field.label}</label>
                <input id={`setup-${field.name}`} name={field.name} type={field.type || "text"} placeholder={field.placeholder} autoComplete={field.autoComplete} minLength={field.minLength} maxLength={field.maxLength} aria-describedby={field.help ? `setup-${field.name}-help` : undefined} required className="min-h-11 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-base outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30" />
                {field.help && <p id={`setup-${field.name}-help`} className="mt-2 break-words text-sm leading-6 text-slate-400">{field.help}</p>}
              </div>)}
            </fieldset>)}
            <div className="space-y-3 border-t border-slate-700 pt-5">
              <h2 className="font-semibold">3. Create your admin account</h2>
              <p className="text-sm leading-6 text-slate-400">After creating your account, log in as Admin. You won’t need an email confirmation. Additional admins can sign up with the correct admin key.</p>
              <button disabled={busy} className="min-h-11 w-full rounded-lg bg-indigo-700 px-4 py-2 font-medium hover:bg-indigo-600 disabled:opacity-60">{busy ? "Creating your account…" : "Create admin account"}</button>
            </div>
          </form>
        </>}
        {state === "success" && <p role="status" className="my-5 leading-7 text-emerald-300">Your admin account is ready. Log in to open your admin dashboard.</p>}
        {state === "success" && <button onClick={() => { setError(""); setState("open"); }} className="mr-3 mt-5 min-h-11 rounded-lg border border-slate-600 px-5 py-2 hover:border-indigo-400">Create another admin account</button>}
        {state === "unavailable" && <div className="mt-5"><h2 className="font-semibold">Admin signup is unavailable</h2><p className="mt-2 leading-7 text-slate-300">Check your connection or contact the site administrator, then try again.</p></div>}
        {error && <p ref={alert} tabIndex={-1} role="alert" className="mt-5 rounded-lg border border-rose-800 bg-rose-950/40 p-4 text-sm text-rose-200">{error}</p>}
        {state === "unavailable" && <button onClick={() => { setState("loading"); setError(""); setAttempt(value => value + 1); }} className="mt-5 min-h-11 rounded-lg border border-slate-600 px-4 hover:border-indigo-400">Try again</button>}
        <button onClick={() => setLoginOpen(true)} disabled={busy} className="mt-5 min-h-11 rounded-lg border border-indigo-500 px-5 py-2 hover:bg-indigo-500/10 disabled:opacity-60">Log in as Admin</button>
      </section>
      {loginOpen && <LogInModal initialRole="admin" onClose={() => setLoginOpen(false)} />}
    </main>
  );
}
