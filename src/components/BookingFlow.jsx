import { useEffect, useRef, useState } from "react";
import { svcById, peso, t12, shortDate, barberName, groupServices } from "../lib/format";
import { slots, nextDays, isFree, isClosed, pickFreeBarber } from "../lib/slots";
import { useContent } from "../lib/content";
import { fetchTaken, createBooking, friendlyError } from "../lib/api";
import { VerifyEmail, ASKS_EMAIL_CODE } from "./Gates";
import { BarberPhoto } from "./Art";
import QrPass from "./QrPass";

const TITLES = ["Choose a service", "Pick a barber and time", "Your details", "Confirm your booking"];

function initial(preset = {}) {
  const firstOpen = nextDays(14).find((d) => !isClosed(d)) ?? nextDays(1)[0];
  return {
    step: preset.service ? 1 : 0,
    service: preset.service ?? null,
    barber: preset.barber ?? "any",
    date: firstOpen,
    time: null,
    name: "", phone: "", email: "", notes: "", terms: false,
    verified: null, done: null,
  };
}

export default function BookingFlow({ preset, onFinish, onStep }) {
  const [s, setS] = useState(() => initial(preset));
  const [taken, setTaken] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const top = useRef(null);
  const { content } = useContent();
  const groups = groupServices(content.services.filter((x) => x.active));
  const barbers = content.barbers.filter((b) => b.active);
  const set = (patch) => setS((p) => ({ ...p, ...patch }));

  useEffect(() => {
    onStep?.(s.step);
    setErr("");
    top.current?.scrollIntoView({ block: "nearest" });
  }, [s.step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load booked times whenever the day changes
  useEffect(() => {
    if (s.step !== 1) return;
    let live = true;
    setTaken(null);
    fetchTaken(s.date)
      .then((t) => live && setTaken(t))
      .catch((e) => live && (setErr(friendlyError(e)), setTaken(new Set())));
    return () => { live = false; };
  }, [s.step, s.date]);

  const svc = svcById(s.service);
  const verified = s.verified && s.verified === s.email.trim().toLowerCase();

  const checkDetails = () =>
    !s.name.trim() ? "Please enter your name."
    : !/^09\d{9}$/.test(s.phone) ? "Enter an 11-digit mobile number starting with 09."
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email.trim()) ? "Please enter a valid email."
    : !s.terms ? "Please agree to the booking policy." : "";

  const ready = [!!s.service, s.time != null && !!taken, true, verified][s.step];

  const next = () => {
    if (s.step === 2) {
      const e = checkDetails();
      if (e) return setErr(e);
    }
    if (s.step === 3) return submit();
    set({ step: s.step + 1 });
  };

  const submit = async () => {
    setBusy(true);
    setErr("");
    try {
      const fresh = await fetchTaken(s.date);
      const barber = s.barber === "any" ? pickFreeBarber(fresh, s.time) : s.barber;
      if (!barber || !isFree(fresh, barber, s.date, s.time)) throw new Error("slot_taken");
      const booking = await createBooking({
        name: s.name.trim(), phone: s.phone, email: s.email.trim().toLowerCase(),
        barber, services: [s.service], date: s.date, time: s.time, notes: s.notes.trim(),
      });
      set({ done: booking, step: 4 });
    } catch (e) {
      setErr(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };

  if (s.step === 4)
    return (
      <div className="flow">
        <div className="done-head">
          <span className="okmark" aria-hidden="true">✓</span>
          <div><h3 className="flow-title">You're booked!</h3><p className="sub">We'll confirm soon. Show this QR at the counter.</p></div>
        </div>
        <QrPass booking={s.done} />
        <div className="flow-nav">
          <button className="btn line" onClick={() => { setS(initial()); setTaken(null); }}>Book another</button>
          <a className="btn solid" href="#my-booking" onClick={() => onFinish?.()}>My bookings</a>
        </div>
      </div>
    );

  return (
    <div className="flow">
      <div ref={top} />
      <div className="progress" aria-hidden="true">{TITLES.map((t, i) => <span key={t} className={i <= s.step ? "on" : ""} />)}</div>
      <p className="step-no">Step {s.step + 1} of 4</p>
      <h3 className="flow-title">{TITLES[s.step]}</h3>

      {s.step === 0 && groups.map((g) => (
        <div key={g.name} className="opt-group">
          <p className="label">{g.name}</p>
          {g.items.map((it) => (
            <button key={it.id} className={"opt" + (s.service === it.id ? " sel" : "")} aria-pressed={s.service === it.id} onClick={() => set({ service: it.id })}>
              <span className="radio" aria-hidden="true" />
              <span className="opt-main"><b>{it.name}</b>{it.description && <small>{it.description}</small>}</span>
              <span className="price">{peso(it.price)}</span>
            </button>
          ))}
        </div>
      ))}

      {s.step === 1 && (
        <>
          <p className="label">Barber</p>
          <div className="chips">
            <button className={"chip" + (s.barber === "any" ? " sel" : "")} onClick={() => set({ barber: "any", time: null })}>
              <span className="chip-av any">Any</span>Any available
            </button>
            {barbers.map((b) => (
              <button key={b.id} className={"chip" + (s.barber === b.id ? " sel" : "")} onClick={() => set({ barber: b.id, time: null })}>
                <span className="chip-av"><BarberPhoto b={b} /></span>{b.name.split(" ")[0]}
              </button>
            ))}
          </div>
          <p className="label">Date</p>
          <div className="days">
            {nextDays(14).map((d) => {
              const x = new Date(d + "T00:00");
              return (
                <button key={d} className={"day" + (s.date === d ? " sel" : "")} disabled={isClosed(d)} title={isClosed(d) ? "Closed" : undefined} onClick={() => { if (d !== s.date) setTaken(null); set({ date: d, time: null }); }}>
                  <small>{x.toLocaleDateString("en-US", { weekday: "short" })}</small>
                  <b>{x.getDate()}</b>
                </button>
              );
            })}
          </div>
          <p className="label">Time</p>
          {!taken ? (
            <p className="sub">Checking open times…</p>
          ) : isClosed(s.date) ? (
            <p className="sub">The shop is closed on this day. Please pick another date.</p>
          ) : slots().some((h) => isFree(taken, s.barber, s.date, h)) ? (
            <div className="times">
              {slots().map((h) => (
                <button key={h} className={"time" + (s.time === h ? " sel" : "")} disabled={!isFree(taken, s.barber, s.date, h)} onClick={() => set({ time: h })}>
                  {t12(h)}
                </button>
              ))}
            </div>
          ) : (
            <p className="sub">No open times on this day. Try another date{s.barber !== "any" ? " or barber" : ""}.</p>
          )}
        </>
      )}

      {s.step === 2 && (
        <div className="form">
          <label htmlFor="nm">Full name</label>
          <input id="nm" type="text" autoComplete="name" maxLength={100} value={s.name} onChange={(e) => set({ name: e.target.value })} />
          <label htmlFor="ph">Mobile number</label>
          <input id="ph" type="tel" inputMode="numeric" autoComplete="tel" maxLength={11} placeholder="09XXXXXXXXX" value={s.phone} onChange={(e) => set({ phone: e.target.value.replace(/\D/g, "") })} />
          <label htmlFor="em">Email <small>for your booking code</small></label>
          <input id="em" type="email" autoComplete="email" value={s.email} onChange={(e) => set({ email: e.target.value })} />
          <label htmlFor="notes">Note for your barber <small>optional</small></label>
          <input id="notes" type="text" maxLength={300} placeholder="e.g. Low fade, keep the top long" value={s.notes} onChange={(e) => set({ notes: e.target.value })} />
          <label className="check">
            <input id="tc" type="checkbox" checked={s.terms} onChange={(e) => set({ terms: e.target.checked })} />
            <span>I agree to the booking policy and to the shop using my details for this booking.</span>
          </label>
          {content.shop.policy?.length > 0 && <ul className="policy small">{content.shop.policy.map((p) => <li key={p}>{p}</li>)}</ul>}
        </div>
      )}

      {s.step === 3 && (
        <>
          <dl className="summary">
            <div><dt>Service</dt><dd>{svc?.name}</dd></div>
            <div><dt>Barber</dt><dd>{barberName(s.barber)}</dd></div>
            <div><dt>When</dt><dd>{shortDate(s.date)}, {t12(s.time)}</dd></div>
            <div><dt>Name</dt><dd>{s.name}</dd></div>
            <div><dt>Mobile</dt><dd>{s.phone}</dd></div>
            {s.notes && <div><dt>Note</dt><dd>{s.notes}</dd></div>}
            <div className="total"><dt>Total, pay at the shop</dt><dd>{peso(svc?.price ?? 0)}</dd></div>
          </dl>
          {ASKS_EMAIL_CODE && <p className="label">Verify your email</p>}
          {verified ? (
            ASKS_EMAIL_CODE && <p className="ok-line">✓ {s.email.trim().toLowerCase()} verified</p>
          ) : (
            <VerifyEmail email={s.email.trim().toLowerCase()} onVerified={(email) => set({ verified: email })} />
          )}
        </>
      )}

      {err && <p className="err" role="alert">{err}</p>}

      <div className="flow-nav">
        {s.step > 0 ? <button className="btn line" onClick={() => set({ step: s.step - 1 })}>Back</button> : <span />}
        {svc && s.step < 3 && <span className="nav-sum">{svc.name}<b>{peso(svc.price)}</b></span>}
        <button className="btn solid" disabled={!ready || busy} onClick={next}>
          {s.step === 3 ? (busy ? "Booking…" : "Confirm booking") : "Continue"}
        </button>
      </div>
    </div>
  );
}
