const storageKey = "event-o-password-recovery";

export function recoveryRequested() {
  return new URLSearchParams(window.location.search).get("password-reset") === "1" ||
    new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
}

export function rememberRecovery(userId) {
  try {
    if (userId) sessionStorage.setItem(storageKey, JSON.stringify({ userId, expires: Date.now() + 3600000 }));
    else sessionStorage.removeItem(storageKey);
  } catch { /* Recovery still works when browser storage is unavailable. */ }
}

export function restoredRecovery() {
  try {
    // A new email callback must establish its own verified recovery session.
    const params = new URLSearchParams(window.location.hash.slice(1));
    if (params.has("access_token") || params.has("error")) {
      rememberRecovery(null);
      return null;
    }
    const saved = JSON.parse(sessionStorage.getItem(storageKey));
    if (saved?.expires > Date.now() && typeof saved.userId === "string") return saved.userId;
  } catch { /* Missing or invalid storage is not a recovery session. */ }
  rememberRecovery(null);
  return null;
}
