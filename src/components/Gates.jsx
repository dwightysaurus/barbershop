import { useEffect, useRef, useState } from "react";
import { useSession, useIsAdmin, signOut, signInAnon, signInWithPassword, isAnon } from "../lib/auth";
import { configured, friendlyError, EMAIL_CODES } from "../lib/supabase";
import EmailSignIn from "./EmailSignIn";

/*
  SUPABASE versions of the sign-in pieces.
  - Customers: email code when VITE_EMAIL_CODES=on, otherwise a quiet
    anonymous sign-in so they can book without email (testing mode).
  - Shop staff: email + password.
  The demo version of this project has a file with the same name.
*/

export const ASKS_EMAIL_CODE = EMAIL_CODES;

const Setup = () => (
  <p className="hint">Setup needed: add your Supabase keys to the .env file (README, step 3).</p>
);

// Step 4 of booking: make sure the customer has a session the database accepts
export function VerifyEmail({ email, onVerified }) {
  const session = useSession();
  const current = session?.user?.email?.toLowerCase();
  const [err, setErr] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (session === undefined) return;
    if (!EMAIL_CODES) {
      // Testing mode: any session works (anonymous, or a signed-in admin booking for a walk-in)
      if (session) return onVerified(email);
      if (started.current) return;
      started.current = true;
      signInAnon().then(() => onVerified(email)).catch((e) => { started.current = false; setErr(friendlyError(e)); });
      return;
    }
    if (current && current === email) onVerified(email);
  }, [session, current, email]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!configured) return <Setup />;
  if (!EMAIL_CODES) return err ? <p className="err">{err}</p> : null;
  if (session === undefined) return <p className="sub">Checking…</p>;
  if (current && current !== email)
    return (
      <p className="sub">
        You're signed in as {current}. <button className="text-link" onClick={signOut}>Sign out</button> to use {email}.
      </p>
    );
  return <EmailSignIn email={email} onSignedIn={() => onVerified(email)} />;
}

// My bookings
export function CustomerGate({ children }) {
  const session = useSession();
  if (!configured) return <Setup />;
  if (session === undefined) return <p className="sub">Loading…</p>;
  if (!EMAIL_CODES) {
    // Testing mode: bookings made on this device (same anonymous session)
    return children({ label: session && !isAnon(session) ? `Signed in as ${session.user.email}` : "Bookings made on this device" });
  }
  if (!session || isAnon(session))
    return (
      <div className="signin">
        <p className="sub">Enter the email you booked with and we'll send you a code.</p>
        <EmailSignIn />
      </div>
    );
  return children({ label: `Signed in as ${session.user.email}`, signOut });
}

// Dashboard: staff email + password, and the email must be in the admins table
export function AdminGate({ children }) {
  const session = useSession();
  const admin = useIsAdmin(session);
  const loggedIn = session && !isAnon(session);
  if (!configured) return <Setup />;
  if (session === undefined || (loggedIn && admin === undefined)) return <p className="sub">Loading…</p>;
  if (!loggedIn) return <StaffLogin />;
  if (!admin)
    return (
      <div className="signin">
        <p className="sub">{session.user.email} isn't a shop admin. Add it to the admins table in Supabase (README, step 5), then sign in again.</p>
        <button className="btn line" onClick={signOut}>Sign out</button>
      </div>
    );
  return children({ label: `Signed in as ${session.user.email} · updates live`, signOut });
}

function StaffLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const login = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return setErr("Enter your email and password.");
    setBusy(true);
    setErr("");
    try {
      await signInWithPassword(email, password);
    } catch (x) {
      setErr(friendlyError(x));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="signin" onSubmit={login}>
      <p className="sub">Staff only. Use the email and password created in Supabase.</p>
      <label htmlFor="st-email">Email</label>
      <input id="st-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="st-pass">Password</label>
      <input id="st-pass" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn solid mt" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
