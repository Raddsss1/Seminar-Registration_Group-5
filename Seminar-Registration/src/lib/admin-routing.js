const views = new Set(["database", "events", "accounts"]);

export function readAdminRoute(hash) {
  const url = new URL(hash.replace(/^#/, "") || "/", "https://event-o.invalid");
  const [, area, view] = url.pathname.split("/");
  return { admin: area === "admin", view: views.has(view) ? view : "database" };
}

export function openAdmin() { window.location.hash = "/admin/database"; }
