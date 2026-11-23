import { readAttendeeRoute } from "./attendee-routing.js";
import { readOrganizerRoute } from "./organizer-routing.js";
import { readAdminRoute } from "./admin-routing.js";

export function workspaceRedirect(role, hash) {
  if (role === "attendee") return readAttendeeRoute(hash).attendee ? "" : "#/attendee/events";
  if (role === "organizer") return readOrganizerRoute(hash).organizer ? "" : "#/organizer/events";
  if (role === "admin") return readAdminRoute(hash).admin ? "" : "#/admin/database";
  return "";
}
