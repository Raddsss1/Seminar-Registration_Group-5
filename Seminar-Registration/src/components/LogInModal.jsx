import { useId, useRef, useState } from "react";
import SignUpModal from "./SignUpModal";
import ModalDialog from "./ModalDialog";
import { signIn } from "../lib/supabase";
import { openAttendee, readAttendeeRoute } from "../lib/attendee-routing";
import { openOrganizer, readOrganizerRoute } from "../lib/organizer-routing";
import { useAuth } from "../context/AuthContext";
import { openAdmin, readAdminRoute } from "../lib/admin-routing";
import ForgotPasswordForm from "./ForgotPasswordForm";

const ROLES = { attendee: "Attendee", organizer: "Organizer", admin: "Admin" };
const EMPTY = { email: "", password: "" };

export default function LogInModal({ onClose, onLogin = signIn, initialRole = "attendee" }) {
  const { authenticate } = useAuth();
  const uid = useId();
  const form = useRef(null);
  const [signUpOpen, setSignUpOpen] = useState(false);
  const [role, setRole] = useState(ROLES[initialRole] ? initialRole : "attendee");
  const [values, setValues] = useState(EMPTY);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    if (loading) return;
    let invalid;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) invalid = { field: "email", message: "Enter a valid email address." };
    else if (values.password.length < 6) invalid = { field: "password", message: "Password must be at least 6 characters." };
    if (invalid) {
      setError(invalid);
      form.current.elements.namedItem(invalid.field)?.focus();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await authenticate(onLogin, { role, ...values });
      if (role === "attendee" && !readAttendeeRoute(window.location.hash).attendee) openAttendee();
      if (role === "organizer" && !readOrganizerRoute(window.location.hash).organizer) openOrganizer();
      if (role === "admin" && !readAdminRoute(window.location.hash).admin) openAdmin();
      onClose?.();
    } catch (err) {
      setError({ message: err?.message || "Something went wrong. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  if (forgotPassword) return <ModalDialog key="forgot-password" title="Forgot your password?" onClose={onClose} narrow><ForgotPasswordForm initialEmail={values.email} onBack={() => { setForgotPassword(false); setValues(previous => ({ ...previous, password: "" })); setError(null); }} /></ModalDialog>;

  return (
    <>
      <ModalDialog title="Welcome Back" onClose={onClose} busy={loading} narrow>
        <p className="mb-6 text-sm text-slate-400">Please enter your details to continue.</p>
        <form ref={form} onSubmit={handleSubmit} noValidate className="space-y-5">
          <fieldset disabled={loading} className="space-y-5 disabled:opacity-70">
            <fieldset className="grid grid-cols-3 gap-2 rounded-lg bg-slate-900 p-2">
              <legend className="sr-only">Account type</legend>
              {Object.entries(ROLES).map(([key, label]) => (
                <label key={key} className="min-w-0 cursor-pointer">
                  <input type="radio" name={uid + "-role"} value={key} checked={role === key} onChange={() => { setRole(key); setValues(EMPTY); setShowPw(false); setError(null); }} className="peer sr-only" />
                  <span className="flex min-h-11 items-center justify-center rounded-md px-1 text-sm text-slate-400 peer-checked:bg-indigo-700 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-300">{label}</span>
                </label>
              ))}
            </fieldset>
            {["email", "password"].map(name => {
              const password = name === "password";
              const inputId = uid + "-" + name;
              return (
                <div key={name}>
                  <label htmlFor={inputId} className="mb-2 block text-sm text-slate-300">{password ? "Password" : "Email"}</label>
                  <div className="relative">
                    <input id={inputId} name={name} type={password ? (showPw ? "text" : "password") : "email"} autoComplete={password ? "current-password" : "email"} value={values[name]} onChange={event => { setValues(previous => ({ ...previous, [name]: event.target.value })); setError(null); }} aria-invalid={error?.field === name || undefined} aria-describedby={error ? uid + "-error" : undefined} className={"min-h-11 w-full rounded-lg border border-indigo-800 bg-slate-900 px-3 py-2 text-base text-white outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/30 " + (password ? "pr-20" : "")} />
                    {password && <button type="button" aria-label={showPw ? "Hide password" : "Show password"} aria-pressed={showPw} onClick={() => setShowPw(value => !value)} className="absolute inset-y-0 right-1 min-w-16 rounded-md px-2 text-sm text-slate-300 hover:text-white">{showPw ? "Hide" : "Show"}</button>}
                  </div>
                </div>
              );
            })}
          </fieldset>
          <button type="button" disabled={loading} onClick={() => setForgotPassword(true)} className="block min-h-11 ml-auto rounded-md px-2 text-sm text-indigo-300 hover:text-indigo-200 disabled:opacity-60">Forgot password?</button>
          {error && <p id={uid + "-error"} role="alert" className="text-sm text-rose-300">{error.message}</p>}
          <button type="submit" disabled={loading} className="min-h-11 w-full rounded-lg bg-indigo-700 px-4 py-2 text-white hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Signing in…" : "Log In"}</button>
        </form>
        {role !== "admin" && <p className="mt-5 text-center text-sm text-slate-300">Don’t have an account? <button type="button" disabled={loading} onClick={() => setSignUpOpen(true)} className="min-h-11 rounded-md px-2 text-indigo-300 hover:text-indigo-200 disabled:opacity-50">Sign Up</button></p>}
        {role === "admin" && <div className="mt-5 rounded-lg border border-slate-700 p-4 text-center text-sm text-slate-300"><p>Don’t have an admin account?</p><button type="button" disabled={loading} onClick={() => { window.location.hash = "/signup/admin"; onClose?.(); }} className="min-h-11 rounded-md px-2 text-indigo-300 hover:text-indigo-200 disabled:opacity-50">Sign up as Admin</button><p className="text-xs leading-5 text-slate-400">A valid admin key is required.</p></div>}
      </ModalDialog>
      {signUpOpen && <SignUpModal initialRole={role} onClose={() => setSignUpOpen(false)} onSwitchToLogin={() => setSignUpOpen(false)} />}
    </>
  );
}
