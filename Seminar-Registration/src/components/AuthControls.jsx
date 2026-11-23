import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import LogInModal from "./LogInModal";

export default function AuthControls({ onOpenLogin, onSignedOut }) {
  const { user, ready } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const logOut = async () => {
    setBusy(true);
    setError("");
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      onSignedOut?.();
    } catch {
      setError("Could not log out. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-col items-end gap-1">
        <button
          disabled={!ready || busy}
          onClick={user ? logOut : () => { onOpenLogin?.(); setLoginOpen(true); }}
          className="min-h-11 shrink-0 cursor-pointer whitespace-nowrap bg-indigo-600 hover:bg-indigo-800 text-white py-2 px-4 rounded-md disabled:opacity-60"
        >
          {!ready ? "Loading…" : user ? (busy ? "Logging out…" : "Log out") : "Log in"}
        </button>
        {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
      </div>
      {loginOpen && <LogInModal onClose={() => setLoginOpen(false)} />}
    </>
  );
}
