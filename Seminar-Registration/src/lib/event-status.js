export function eventState(event, now = Date.now()) {
  if (event.status === "cancelled") return "cancelled";
  if (new Date(event.ends_at).getTime() <= now) return "done";
  if (new Date(event.starts_at).getTime() <= now) return "in_progress";
  return "upcoming";
}

export const eventStateLabel = { upcoming: "Upcoming", in_progress: "In progress", done: "Done", cancelled: "Cancelled" };
