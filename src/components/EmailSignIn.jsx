import { useState } from "react";
import { sendCode, verifyCode } from "../lib/auth";
import { friendlyError } from "../lib/supabase";

// Two-step email login: send a code, then type it in.
// Pass `email` to lock the address (booking), or leave it out to ask for one.
export default function EmailSignIn({ email: fixedEmail, onSignedIn }) {
  const [email, setEmail] = useState(fixedEmail || "");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [wait, setWait] = useState(0);
  const target = (fixedEmail || email).trim().toLowerCase();

  const send = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) return setErr("Please enter a valid email.");
    setBusy(true);
    setErr("");
    try {
      await sendCode(target);
      setSent(true);
      setCode("");
      setWait(60);
      const t = setInterval(() => setWait((w) => (w <= 1 ? (clearInterval(t), 0) : w - 1)), 1000);
    } catch (e) {
      setErr(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (code.length < 6) return setErr("Enter the code from your email.");
    setBusy(true);
    setErr("");
    try {
      const session = await verifyCode(target, code);
      onSignedIn?.(session);
    } catch (e) {
      setErr(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="verify-box">
      {!fixedEmail && (
        <>
          <label htmlFor="si-email">Email</label>
          <input id="si-email" type="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setSent(false); }} onKeyDown={(e) => e.key === "Enter" && !sent && send()} />
        </>
      )}
      <p className="sub">{sent ? <>Code sent to <b>{target}</b>. Check your inbox and spam folder.</> : fixedEmail ? <>We'll send a code to <b>{fixedEmail}</b>.</> : null}</p>
      <div className="verify">
        <button className="btn line" onClick={send} disabled={busy || wait > 0}>
          {wait > 0 ? `Resend in ${wait}s` : sent ? "Resend code" : "Send code"}
        </button>
        {sent && (
          <>
            <input id="si-code" inputMode="numeric" autoComplete="one-time-code" maxLength={10} placeholder="Code" aria-label="Code from your email" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} onKeyDown={(e) => e.key === "Enter" && verify()} />
            <button className="btn solid" onClick={verify} disabled={busy}>{busy ? "Checking…" : "Verify"}</button>
          </>
        )}
      </div>
      {err && <p className="err" role="alert">{err}</p>}
    </div>
  );
}
