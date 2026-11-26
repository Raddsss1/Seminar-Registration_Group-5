import { useEffect, useId, useRef, useState } from "react";
import { signUp } from "../lib/supabase";
import ModalDialog from "./ModalDialog";
import { openAttendee } from "../lib/attendee-routing";
import { openOrganizer } from "../lib/organizer-routing";
import { GMAIL_SIGNUP_MESSAGE, isGmailAddress } from "../lib/signup-email";

/* ------------------------------------------------------------------ */
/*  CONFIG: edit roles, steps and fields here only                     */
/* ------------------------------------------------------------------ */

// Each role is a list of steps. A step is a group of fields that must be
// valid before the user can move on.
const ROLES = {
  attendee: {
    label: "Attendee",
    steps: [
      {
        title: "Create your account",
        fields: ["email", "password", "confirmPassword"],
      },
      { title: "Who are you?", fields: ["firstName", "lastName"] },
      { title: "What's your status?", fields: ["status"] },
    ],
  },
  organizer: {
    label: "Organizer",
    steps: [
      {
        title: "Create your account",
        fields: ["email", "password", "confirmPassword"],
      },
      {
        title: "Your organization",
        fields: ["companyName", "representativeName"],
      },
    ],
  },
};

const MIN_PASSWORD_LENGTH = 8;

// Reusable validators
const textLength =
  (label, min = 2, max = 80) =>
  (v) => {
    const len = v.trim().length;
    if (len === 0) return `${label} is required.`;
    if (len < min) return `${label} must be at least ${min} characters.`;
    if (len > max) return `${label} must be ${max} characters or fewer.`;
    return "";
  };

// How each field looks and how it is validated.
// validate(value, allValues) returns an error string, or "" when valid.
const FIELDS = {
  email: {
    label: "Email (@gmail.com only)",
    type: "email",
    placeholder: "yourname@gmail.com",
    autoComplete: "email",
    validate: (v) =>
      isGmailAddress(v) ? "" : GMAIL_SIGNUP_MESSAGE,
  },
  password: {
    label: "Password",
    type: "password",
    placeholder: "••••••••",
    autoComplete: "new-password",
    validate: (v) =>
      v.length >= MIN_PASSWORD_LENGTH
        ? ""
        : `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
  },
  confirmPassword: {
    label: "Confirm password",
    type: "password",
    placeholder: "••••••••",
    autoComplete: "new-password",
    validate: (v, all) => {
      if (!v) return "Confirm your password.";
      return v === all.password ? "" : "Passwords don't match.";
    },
  },
  firstName: {
    label: "First name",
    type: "text",
    placeholder: "Enter your first name",
    autoComplete: "given-name",
    validate: textLength("First name", 2, 50),
  },
  lastName: {
    label: "Last name",
    type: "text",
    placeholder: "Enter your last name",
    autoComplete: "family-name",
    validate: textLength("Last name", 2, 50),
  },
  status: {
    label: "Status",
    type: "choice",
    options: ["Student", "Employed", "Unemployed"],
    validate: (v) => (v ? "" : "Choose one option."),
  },
  companyName: {
    label: "Company name",
    type: "text",
    placeholder: "Acme Events Inc.",
    autoComplete: "organization",
    validate: textLength("Company name", 2, 100),
  },
  representativeName: {
    label: "Name of representative",
    type: "text",
    placeholder: "Enter your first and last name",
    autoComplete: "name",
    validate: textLength("Representative name", 2, 80),
  },
};

// Fields that get the Show/Hide toggle
const PASSWORD_FIELDS = new Set(["password", "confirmPassword"]);

// Fields that must never be sent to the backend
const CLIENT_ONLY_FIELDS = new Set(["confirmPassword"]);

// Built from FIELDS, so a new field never needs to be added in two places
const EMPTY_VALUES = Object.fromEntries(
  Object.keys(FIELDS).map((k) => [k, ""]),
);

/* ------------------------------------------------------------------ */

export default function SignUpModal({ onClose, onSignUp = signUp, onSwitchToLogin, initialRole = "attendee" }) {
  const uid = useId();
  const [role, setRole] = useState(initialRole === "organizer" ? "organizer" : "attendee");
  const [step, setStep] = useState(0);
  const [values, setValues] = useState(EMPTY_VALUES);
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState({}); // { [field]?: string, form?: string }
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const formRef = useRef(null);
  const previousStep = useRef(step);

  const steps = ROLES[role].steps;
  const current = steps[step];
  const isLast = step === steps.length - 1;

  useEffect(() => {
    if (previousStep.current !== step) formRef.current?.querySelector("input")?.focus();
    previousStep.current = step;
  }, [step]);

  useEffect(() => {
    if (Object.keys(errors).length) {
      formRef.current?.querySelector('input[aria-invalid="true"], [aria-invalid="true"] input')?.focus();
    }
  }, [errors]);

  /* ---------- helpers ---------- */

  // Returns { field: message } for the given step (empty object = valid)
  const validateStep = (stepIndex, vals = values) => {
    const result = {};
    for (const name of steps[stepIndex].fields) {
      const msg = FIELDS[name].validate(vals[name], vals);
      if (msg) result[name] = msg;
    }
    return result;
  };

  const handleRoleChange = (key) => {
    if (key === role) return;
    setRole(key);
    setStep(0);
    // Keep the email; clear everything else so nothing lingers across roles
    setValues((prev) => ({ ...EMPTY_VALUES, email: prev.email }));
    setShowPw(false);
    setErrors({});
  };

  const handleChange = (name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    // Clear only this field's error and the general form error
    setErrors((prev) => {
      if (!prev[name] && !prev.form) return prev;
      const rest = { ...prev };
      delete rest[name];
      delete rest.form;
      return rest;
    });
  };

  const handleBack = () => {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); // also covers Enter key inside inputs
    if (loading) return;

    // 1) The current step must be valid before moving on or submitting
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length) return setErrors(stepErrors);

    // 2) Not the last step: just advance
    if (!isLast) {
      setErrors({});
      setStep((s) => s + 1);
      return;
    }

    // 3) Last step: re-check every step before sending, as a safety net
    //    (jump back to the first step that has a problem)
    for (let i = 0; i < steps.length; i++) {
      const errs = validateStep(i);
      if (Object.keys(errs).length) {
        setStep(i);
        return setErrors(errs);
      }
    }

    // Build a payload with only this role's fields
    const payload = { role };
    steps.forEach((s) =>
      s.fields.forEach((name) => {
        if (CLIENT_ONLY_FIELDS.has(name)) return;
        const v = values[name];
        payload[name] = name === "password" ? v : v.trim();
      }),
    );

    setLoading(true);
    try {
      const result = await onSignUp(payload);
      setLoading(false);
      setValues(EMPTY_VALUES);
      setSignedIn(Boolean(result?.session));
      setSuccess(result?.session
        ? "Your account has been created. You are signed in."
        : "Check your email for a confirmation link before logging in. If you already have an account, log in instead.");
    } catch (err) {
      setErrors({
        form: err?.message || "Something went wrong. Please try again.",
      });
      setLoading(false);
    }
  };

  /* ---------- field renderers ---------- */

  const renderChoice = (name, f, inputId, errorId, fieldError) => (
    <div
      role="radiogroup"
      aria-labelledby={`${inputId}-label`}
      aria-invalid={fieldError ? "true" : undefined}
      aria-describedby={fieldError ? errorId : undefined}
      className="grid grid-cols-1 sm:grid-cols-3 gap-2"
    >
      {f.options.map((opt) => (
        <label
          key={opt}
          className="min-w-0 cursor-pointer"
        >
          <input type="radio" name={`${uid}-${name}`} value={opt} checked={values[name] === opt} onChange={() => handleChange(name, opt)} aria-describedby={fieldError ? errorId : undefined} className="peer sr-only" />
          <span className="flex min-h-11 items-center justify-center rounded-md border border-indigo-800 bg-slate-800 px-3 py-2 text-sm text-slate-300 peer-checked:border-indigo-400 peer-checked:bg-indigo-700 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-300">{opt}</span>
        </label>
      ))}
    </div>
  );

  const renderInput = (name, f, inputId, errorId, fieldError, autoFocus) => {
    const isPassword = PASSWORD_FIELDS.has(name);
    return (
      <div className="relative">
        <input
          id={inputId}
          name={name}
          type={isPassword && showPw ? "text" : f.type}
          autoComplete={f.autoComplete}
          placeholder={f.placeholder}
          value={values[name]}
          onChange={(e) => handleChange(name, e.target.value)}
          autoFocus={autoFocus}
          aria-invalid={fieldError ? "true" : undefined}
          aria-describedby={fieldError ? errorId : undefined}
          className={`min-h-11 bg-slate-800 p-2 text-base rounded-md border text-white w-full placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition ${
            fieldError
              ? "border-rose-500 focus:border-rose-400"
              : "border-indigo-800 focus:border-indigo-400"
          } ${isPassword ? "pr-16" : ""}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPw((s) => !s)}
            aria-label={showPw ? "Hide passwords" : "Show passwords"}
            aria-pressed={showPw}
            className="min-h-11 cursor-pointer absolute right-2 top-1/2 -translate-y-1/2 text-sm text-slate-400 hover:text-white px-2 py-1"
          >
            {showPw ? "Hide" : "Show"}
          </button>
        )}
      </div>
    );
  };

  /* ---------- render ---------- */

  if (success) {
    const finish = () => { onClose?.(); if (signedIn && role === "attendee") openAttendee(); if (signedIn && role === "organizer") openOrganizer(); };
    return (
      <ModalDialog title="Account registration" onClose={finish} narrow>
        <div className="space-y-4">
          <p role="status">{success}</p>
          <button type="button" autoFocus onClick={finish} className="min-h-11 bg-indigo-600 hover:bg-indigo-700 rounded-md px-4 py-2">Continue</button>
        </div>
      </ModalDialog>
    );
  }

  return (
    <ModalDialog title={step === 0 ? "New here?" : current.title} onClose={onClose} busy={loading} narrow>
      <div>
        <div className="flex flex-col justify-center items-center gap-8 mt-2 mb-6">
          {/* HEADER */}
          <div className="text-center">
            <p className="text-slate-400 text-xs sm:text-sm md:text-base">
              {step === 0
                ? "Sign up and explore Event-O"
                : `Step ${step + 1} of ${steps.length}`}
            </p>
          </div>

          {/* PROGRESS */}
          <div
            className="flex gap-2 w-full"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={step + 1}
            aria-label="Sign-up progress"
          >
            {steps.map((s, i) => (
              <div
                key={s.title}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  i <= step ? "bg-indigo-600" : "bg-slate-800"
                }`}
              />
            ))}
          </div>

          {/* ROLE SELECTOR: only on step 1 so users can't wipe their progress */}
          {step === 0 && (
            <fieldset
              disabled={loading}
              className="grid grid-cols-2 gap-2 w-full p-2 rounded-lg bg-slate-900/60 text-white"
            >
              <legend className="sr-only">Account type</legend>
              {Object.entries(ROLES).map(([key, r]) => (
                <label
                  key={key}
                  className="min-w-0 cursor-pointer"
                >
                  <input type="radio" name={`${uid}-role`} checked={role === key} onChange={() => handleRoleChange(key)} value={key} className="peer sr-only" />
                  <span className="flex min-h-11 items-center justify-center rounded-md text-sm text-slate-400 peer-checked:bg-indigo-700 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-300">{r.label}</span>
                </label>
              ))}
            </fieldset>
          )}

          {/* STEP FORM */}
          <form ref={formRef} onSubmit={handleSubmit} className="w-full space-y-8" noValidate>
            <fieldset disabled={loading} className="space-y-5 disabled:opacity-70">
            {current.fields.map((name, i) => {
              const f = FIELDS[name];
              const inputId = `${uid}-${name}`;
              const errorId = `${inputId}-error`;
              const fieldError = errors[name];

              return (
                <div
                  key={`${role}-${name}`}
                  className={`flex flex-col justify-center gap-2 w-full ${
                    i > 0 ? "mt-4" : ""
                  }`}
                >
                  <label
                    id={`${inputId}-label`}
                    htmlFor={f.type === "choice" ? undefined : inputId}
                    className="text-slate-300"
                  >
                    {f.label}
                  </label>

                  {f.type === "choice"
                    ? renderChoice(name, f, inputId, errorId, fieldError)
                    : renderInput(
                        name,
                        f,
                        inputId,
                        errorId,
                        fieldError,
                        i === 0,
                      )}

                  {fieldError && (
                    <p
                      id={errorId}
                      className="text-sm text-rose-400"
                      role="alert"
                    >
                      {fieldError}
                    </p>
                  )}
                </div>
              );
            })}

            </fieldset>
            {errors.form && (
              <p className="mt-4 text-sm text-rose-400" role="alert">
                {errors.form}
              </p>
            )}

            {/* NAVIGATION */}
            <div className="flex gap-2 mt-6 w-full">
              {step > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  disabled={loading}
                  className="min-h-11 cursor-pointer w-1/3 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 disabled:cursor-not-allowed text-white py-2 px-4 rounded-md transition"
                >
                  Back
                </button>
              )}
              <button
                type="submit"
                disabled={loading}
                className="min-h-11 flex-1 bg-indigo-700 hover:bg-indigo-600 disabled:opacity-60 disabled:cursor-not-allowed text-white py-2 px-4 rounded-md transition"
              >
                {loading
                  ? "Creating account…"
                  : isLast
                    ? "Create account"
                    : "Next"}
              </button>
            </div>
          </form>
          {/* LOG-IN BUTTON */}
          <div className="space-x-2">
            <span className="inline-block">Already have an account? </span>
            <button
              type="button"
              disabled={loading}
              onClick={onSwitchToLogin ?? onClose}
              className="min-h-11 cursor-pointer rounded-md px-2 text-indigo-300 hover:text-indigo-200 disabled:opacity-50"
            >
              Log in
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}

/*
  USAGE (in the parent)

  <SignUpModal
    onClose={() => setModal(null)}
    onSignUp={async (payload) => { await api.signUp(payload); }}
    onSwitchToLogin={() => setModal("login")}
  />

  Payload examples sent to onSignUp:
    attendee:  { role, email, password, firstName, lastName, status }
    organizer: { role, email, password, companyName, representativeName }
*/
