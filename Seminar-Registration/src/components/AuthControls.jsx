import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import LogInModal from "./LogInModal";

export default function AuthControls() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!supabase);
  const [loginOpen, setLoginOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let revision = 0;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      revision += 1;
      if (active) {
        setUser(session?.user ?? null);
        setReady(true);
      }
    });
    const initialRevision = revision;
    supabase.auth.getUser().then(({ data, error: authError }) => {
      if (active && revision === initialRevision) {
        setUser(authError ? null : data.user);
        setReady(true);
      }
    }).catch(() => {
      if (active) setReady(true);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const logOut = async () => {
    setBusy(true);
    setError("");
    try {
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      setUser(null);
    } catch {
      setError("Could not log out. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex flex-col items-end gap-1">
        {user && <span className="max-w-40 truncate text-xs text-slate-300" title={user.email}>{user.email}</span>}
        <button
          disabled={!ready || busy}
          onClick={user ? logOut : () => setLoginOpen(true)}
          className="cursor-pointer bg-indigo-600 hover:bg-indigo-800 text-white py-2 px-4 rounded-md disabled:opacity-60"
        >
          {!ready ? "Loading…" : user ? (busy ? "Logging out…" : "Log out") : "Log in"}
        </button>
        {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
      </div>
      {loginOpen && <LogInModal onClose={() => setLoginOpen(false)} />}
    </>
  );
}
