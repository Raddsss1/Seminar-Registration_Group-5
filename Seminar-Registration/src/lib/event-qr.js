const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function eventJoinLink(eventId, baseUrl) {
  if (!uuid.test(eventId)) throw new Error("This event code is invalid.");
  const url = new URL(baseUrl);
  url.search = "";
  url.hash = `/attendee/events?event=${eventId.toLowerCase()}`;
  return url.href;
}

export function parseEventQr(value, baseUrl) {
  const text = value.trim();
  if (uuid.test(text)) return text.toLowerCase();
  const compact = text.match(/^event-o:event:([0-9a-f-]+)$/i);
  if (compact && uuid.test(compact[1])) return compact[1].toLowerCase();
  try {
    if (text.length > 2048) throw new Error();
    const base = new URL(baseUrl);
    const url = new URL(text, text.startsWith("#/") ? base : undefined);
    if (!["https:", "http:"].includes(url.protocol) || url.origin !== base.origin || url.pathname !== base.pathname) throw new Error();
    const route = new URL(url.hash.slice(1), "https://event-o.invalid");
    const eventId = route.searchParams.get("event");
    if (route.pathname === "/attendee/events" && uuid.test(eventId || "")) return eventId.toLowerCase();
  } catch { /* Invalid or unrelated QR content is never navigated to. */ }
  throw new Error("This is not an Event-O event QR code. Use a code or event link from this site.");
}
