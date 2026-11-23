const views = new Set(["events", "create", "edit", "attendees", "qr", "account"]);

export function readOrganizerRoute(hash) {
  const url = new URL(hash.replace(/^#/, "") || "/", "https://event-o.invalid");
  const [, area, view] = url.pathname.split("/");
  return { organizer: area === "organizer", view: views.has(view) ? view : "events", eventId: url.searchParams.get("event") || "" };
}

export function openOrganizer(view = "events", eventId = "") {
  window.location.hash = `/organizer/${views.has(view) ? view : "events"}${eventId ? `?event=${encodeURIComponent(eventId)}` : ""}`;
}
