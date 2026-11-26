export const GMAIL_SIGNUP_MESSAGE = "Use a Gmail address ending in @gmail.com to sign up.";

export function isGmailAddress(value) {
  return typeof value === "string" && value.trim().length <= 254 && /^[a-z0-9._%+-]+@gmail\.com$/i.test(value.trim());
}

export function normalizeSignupEmail(value) {
  if (!isGmailAddress(value)) throw new Error(GMAIL_SIGNUP_MESSAGE);
  return value.trim().toLowerCase();
}
