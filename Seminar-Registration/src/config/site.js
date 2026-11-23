// Public contact information only. Vite exposes this value to visitors.
const email = import.meta.env.VITE_CONTACT_EMAIL?.trim() || "";
export const contactEmail = /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email) ? email : "";
