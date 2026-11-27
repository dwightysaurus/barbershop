import { useEffect, useState } from "react";
import { supabase, configured } from "./supabase";

// Email sign-in with a one-time code (Supabase Auth). The same code
// verifies a customer's email and logs shop admins into the dashboard.

export async function sendCode(email) {
  if (!configured) throw new Error("Supabase is not configured");
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyCode(email, token) {
  if (!configured) throw new Error("Supabase is not configured");
  const { data, error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: "email" });
  if (error) throw error;
  return data.session;
}

// Customer booking without an email code (testing mode)
export async function signInAnon() {
  if (!configured) throw new Error("Supabase is not configured");
  const { data, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return data.session;
}

// Shop staff log in with email + password (user created in Supabase → Authentication → Users)
export async function signInWithPassword(email, password) {
  if (!configured) throw new Error("Supabase is not configured");
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw error;
  return data.session;
}

export const isAnon = (session) => !!session?.user?.is_anonymous;

export async function signOut() {
  if (configured) await supabase.auth.signOut();
}

// Current signed-in user (or null); undefined while still checking
export function useSession() {
  const [session, setSession] = useState(configured ? undefined : null);
  useEffect(() => {
    if (!configured) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

// Whether the signed-in user is in public.admins
export function useIsAdmin(session) {
  const [admin, setAdmin] = useState(undefined);
  const uid = session?.user?.id;
  useEffect(() => {
    if (!uid) {
      setAdmin(session === undefined ? undefined : false);
      return;
    }
    let live = true;
    setAdmin(undefined);
    supabase.rpc("is_admin").then(({ data, error }) => live && setAdmin(!error && data === true));
    return () => {
      live = false;
    };
  }, [uid, session]);
  return admin;
}
