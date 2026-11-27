import { useEffect } from "react";
import { useSession, useIsAdmin, signOut } from "../lib/auth";
import { configured } from "../lib/supabase";
import EmailSignIn from "./EmailSignIn";

/*
  SUPABASE versions of the sign-in pieces (real email codes and admin login).
  The demo version of this project has a file with the same name.
*/

const Setup = () => (
  <p className="hint">Setup needed: add your Supabase keys to the .env file (README, step 3).</p>
);

// Email check before submitting a booking
export function VerifyEmail({ email, onVerified }) {
  const session = useSession();
  const current = session?.user?.email?.toLowerCase();

  // Already signed in with this email (e.g. booked before): no new code needed
  useEffect(() => {
    if (current && current === email) onVerified(email);
  }, [current, email]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!configured) return <Setup />;
  if (session === undefined) return <p className="sub">Checking…</p>;
  if (current && current !== email)
    return (
      <p className="sub">
        You're signed in as {current}. <button className="text-link" onClick={signOut}>Sign out</button> to use {email}.
      </p>
    );
  return <EmailSignIn email={email} onSignedIn={() => onVerified(email)} />;
}

// My bookings: sign in with the email used for booking
export function CustomerGate({ children }) {
  const session = useSession();
  if (!configured) return <Setup />;
  if (session === undefined) return <p className="sub">Loading…</p>;
  if (!session)
    return (
      <div className="signin">
        <p className="sub">Enter the email you booked with and we'll send you a code.</p>
        <EmailSignIn />
      </div>
    );
  return children({ label: `Signed in as ${session.user.email}`, signOut });
}

// Dashboard: only emails listed in the admins table
export function AdminGate({ children }) {
  const session = useSession();
  const admin = useIsAdmin(session);
  if (!configured) return <Setup />;
  if (session === undefined || (session && admin === undefined)) return <p className="sub">Loading…</p>;
  if (!session)
    return (
      <div className="signin">
        <p className="sub">Staff only. Sign in with an email listed in the admins table.</p>
        <EmailSignIn />
      </div>
    );
  if (!admin)
    return (
      <div className="signin">
        <p className="sub">{session.user.email} isn't a shop admin. Add it to the admins table in Supabase (README, step 5), then sign in again.</p>
        <button className="btn line" onClick={signOut}>Sign out</button>
      </div>
    );
  return children({ label: `Signed in as ${session.user.email} · updates live`, signOut });
}
