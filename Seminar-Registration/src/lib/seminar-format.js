export const CATEGORIES = ["Technology", "Business", "Education", "Personal development", "Other"];

export function seminarInputDate(value) {
  return value ? new Date(new Date(value).getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 16) : "";
}

export function formatSeminarDate(value) {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit",
  }).format(new Date(value));
}

export function seminarPayload(values, now = Date.now()) {
  const startsAt = new Date(`${values.starts_at}+08:00`);
  const endsAt = new Date(`${values.ends_at}+08:00`);
  if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= now) {
    throw new Error("Choose a start date and time in the future.");
  }
  if (!Number.isFinite(endsAt.getTime()) || endsAt <= startsAt) {
    throw new Error("The end time must be after the start time.");
  }
  const capacity = Number(values.capacity);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000) {
    throw new Error("Capacity must be a whole number between 1 and 100,000.");
  }
  const payload = {};
  for (const [field, label, min, max] of [
    ["title", "Title", 3, 120], ["description", "Description", 20, 5000],
    ["organizer_name", "Organizer name", 2, 100], ["location", "Location", 2, 200],
  ]) {
    const value = values[field].trim();
    if (value.length < min || value.length > max) throw new Error(`${label} must be between ${min} and ${max} characters.`);
    payload[field] = value;
  }
  if (!CATEGORIES.includes(values.category)) throw new Error("Choose a valid category.");
  return { ...payload, category: values.category, capacity, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() };
}
