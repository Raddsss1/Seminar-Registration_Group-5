import { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext } from "./AuthContext";
import { supabase } from "../lib/supabase";

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!supabase);
  const [profileResult, setProfileResult] = useState(null);
  const [profileVersion, setProfileVersion] = useState(0);
  const loginInFlight = useRef(false);
  const pendingLoginUser = useRef(null);

  // Publish a login to the rest of the app only after its role check succeeds.
  const authenticate = useCallback(async (login, payload) => {
    if (loginInFlight.current) throw new Error("A sign-in request is already in progress.");
    loginInFlight.current = true;
    pendingLoginUser.current = null;
    try {
      const result = await login(payload);
      setProfileResult(null);
      setUser(result?.user ?? pendingLoginUser.current);
      setReady(true);
      return result;
    } finally {
      loginInFlight.current = false;
      pendingLoginUser.current = null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let revision = 0;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      revision += 1;
      if (active) {
        if (loginInFlight.current) { pendingLoginUser.current = session?.user ?? null; return; }
        setUser(session?.user ?? null);
        if (!session?.user) setProfileResult(null);
        setReady(true);
      }
    });
    const initialRevision = revision;
    supabase.auth.getUser().then(({ data, error }) => {
      if (active && revision === initialRevision && !loginInFlight.current) {
        setUser(error ? null : data.user);
        setReady(true);
      }
    }).catch(() => { if (active) setReady(true); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId || !supabase) return;
    let active = true;
    supabase.from("profiles").select("*").eq("id", userId).single()
      .then(({ data, error }) => {
        if (active) setProfileResult({ userId, profile: data, error: error ? "Your account profile could not be loaded. Refresh to try again." : "" });
      }).catch(() => {
        if (active) setProfileResult({ userId, profile: null, error: "Your account profile could not be loaded. Refresh to try again." });
      });
    return () => { active = false; };
  }, [userId, profileVersion]);

  useEffect(() => {
    if (!userId) return;
    const checkAccess = () => {
      if (document.visibilityState === "visible") setProfileVersion(value => value + 1);
    };
    const timer = window.setInterval(checkAccess, 30000);
    window.addEventListener("focus", checkAccess);
    document.addEventListener("visibilitychange", checkAccess);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", checkAccess);
      document.removeEventListener("visibilitychange", checkAccess);
    };
  }, [userId]);

  const current = userId && profileResult?.userId === userId ? profileResult : null;
  return (
    <AuthContext.Provider value={{ user, ready, profile: current?.profile ?? null, profileError: current?.error ?? "", refreshProfile: () => setProfileVersion(value => value + 1), authenticate }}>
      {children}
    </AuthContext.Provider>
  );
}
