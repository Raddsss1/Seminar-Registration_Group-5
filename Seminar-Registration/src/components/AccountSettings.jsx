import { useId, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { saveAttendeeProfile, saveOrganizerProfile, changeEmail, changePassword } from "../lib/account";

const input = "mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20";
const button = "mt-5 min-h-11 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium hover:bg-indigo-500 disabled:opacity-50";

export default function AccountSettings() {
  const { user, profile, refreshProfile } = useAuth();
  const organizer = ["organizer", "admin"].includes(profile.role);
  const fields = organizer
    ? [{ name: "company_name", label: "Organization name", placeholder: "Enter your organization name", autoComplete: "organization", max: 100 }, { name: "representative_name", label: "Representative name", placeholder: "Enter your first and last name", autoComplete: "name", max: 80 }]
    : [{ name: "first_name", label: "First name", placeholder: "Enter your first name", autoComplete: "given-name", max: 50 }, { name: "last_name", label: "Last name", placeholder: "Enter your last name", autoComplete: "family-name", max: 50 }];
  const uid = useId();
  const [pending, setPending] = useState("");
  const [feedback, setFeedback] = useState(null);

  const submit = async (event, section) => {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setPending(section);
    setFeedback(null);
    try {
      let message;
      if (section === "profile") { await (organizer ? saveOrganizerProfile(values) : saveAttendeeProfile(values)); refreshProfile(); message = organizer ? "Your organization details have been saved." : "Your profile has been saved."; }
      if (section === "email") message = await changeEmail(values.email);
      if (section === "password") {
        if (values.password !== values.confirm) throw new Error("The new passwords do not match.");
        await changePassword(values.current, values.password);
        form.reset();
        message = "Your password has been updated.";
      }
      setFeedback({ section, message });
    } catch (err) { setFeedback({ section, message: err.message || "Could not save your changes. Please try again.", error: true }); }
    finally { setPending(""); }
  };
  const notice = section => feedback?.section === section && <p role={feedback.error ? "alert" : "status"} className={`mt-4 text-sm leading-6 ${feedback.error ? "text-rose-300" : "text-emerald-300"}`}>{feedback.message}</p>;

  return (
    <section className="mx-auto max-w-4xl" aria-labelledby="account-title">
      <p className="text-sm text-indigo-300">Your details, your settings</p><h1 id="account-title" className="mt-3 text-3xl font-bold sm:text-4xl">My account</h1>
      <p className="mb-8 mt-4 text-slate-400">Keep your profile up to date and manage how you sign in.</p>
      <div className="space-y-6">
        <form onSubmit={event => submit(event, "profile")} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 sm:p-8">
          <h2 className="text-xl font-semibold">{organizer ? "Organization details" : "Profile details"}</h2>
          <fieldset disabled={Boolean(pending)} className="mt-5 grid gap-5 sm:grid-cols-2 disabled:opacity-60">
            {fields.map(field => <label key={field.name} htmlFor={uid + "-" + field.name} className="text-sm text-slate-300">{field.label}<input id={uid + "-" + field.name} name={field.name} placeholder={field.placeholder} autoComplete={field.autoComplete} required minLength={2} maxLength={field.max} defaultValue={profile[field.name] || ""} className={input} /></label>)}
            {!organizer && <label htmlFor={uid + "-status"} className="text-sm text-slate-300">Employment status<select id={uid + "-status"} name="status" defaultValue={profile.status || "Student"} className={input}><option>Student</option><option>Employed</option><option>Unemployed</option></select></label>}
          </fieldset>
          <button disabled={Boolean(pending)} className={button}>{pending === "profile" ? "Saving…" : "Save profile"}</button>{notice("profile")}
        </form>
        <form onSubmit={event => submit(event, "email")} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 sm:p-8">
          <h2 className="text-xl font-semibold">Sign-in email</h2><p className="mt-3 break-all text-sm text-slate-400">Current email: {user.email}</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">Email changes may require confirmation in both inboxes.</p>
          <fieldset disabled={Boolean(pending)} className="mt-5 disabled:opacity-60"><label htmlFor={`${uid}-email`} className="text-sm text-slate-300">New email address<input id={`${uid}-email`} name="email" type="email" autoComplete="email" required maxLength={254} className={input} /></label></fieldset>
          <button disabled={Boolean(pending)} className={button}>{pending === "email" ? "Updating…" : "Update email"}</button>{notice("email")}
        </form>
        <form onSubmit={event => submit(event, "password")} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5 sm:p-8">
          <h2 className="text-xl font-semibold">Change password</h2>
          <fieldset disabled={Boolean(pending)} className="mt-5 space-y-5 disabled:opacity-60">
            <label htmlFor={`${uid}-current`} className="block text-sm text-slate-300">Current password<input id={`${uid}-current`} name="current" type="password" autoComplete="current-password" required className={input} /></label>
            <div className="grid gap-5 sm:grid-cols-2"><label htmlFor={`${uid}-password`} className="text-sm text-slate-300">New password<input id={`${uid}-password`} name="password" type="password" autoComplete="new-password" required minLength={8} className={input} /></label><label htmlFor={`${uid}-confirm`} className="text-sm text-slate-300">Confirm new password<input id={`${uid}-confirm`} name="confirm" type="password" autoComplete="new-password" required minLength={8} className={input} /></label></div>
          </fieldset>
          <p className="mt-3 text-xs text-slate-500">Use at least 8 characters.</p><button disabled={Boolean(pending)} className={button}>{pending === "password" ? "Updating…" : "Update password"}</button>{notice("password")}
        </form>
      </div>
    </section>
  );
}
