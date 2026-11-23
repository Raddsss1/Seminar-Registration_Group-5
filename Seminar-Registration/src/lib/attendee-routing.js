import { useSyncExternalStore } from "react";

const views = new Set(["events", "registrations", "scan", "account"]);
const subscribe = callback => { window.addEventListener("hashchange", callback); return () => window.removeEventListener("hashchange", callback); };
const snapshot = () => window.location.hash;

export function readAttendeeRoute(hash) {
  const url = new URL(hash.replace(/^#/, "") || "/", "https://event-o.invalid");
  const [, area, requested] = url.pathname.split("/");
  return { attendee: area === "attendee", view: views.has(requested) ? requested : "events", eventId: url.searchParams.get("event") || "" };
}

export function useAttendeeRoute() {
  return readAttendeeRoute(useLocationHash());
}

export function useLocationHash() { return useSyncExternalStore(subscribe, snapshot); }

export function openAttendee(view = "events", eventId = "") {
  window.location.hash = `/attendee/${views.has(view) ? view : "events"}${eventId ? `?event=${encodeURIComponent(eventId)}` : ""}`;
}
