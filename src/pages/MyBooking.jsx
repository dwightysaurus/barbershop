import { useCallback, useEffect, useState } from "react";
import { fetchMine, cancelBooking, useLive, friendlyError } from "../lib/api";
import { cancellable } from "../lib/slots";
import { barberName, serviceNames, shortDate, t12 } from "../lib/format";
import { CustomerGate } from "../components/Gates";
import QrPass, { StatusPill } from "../components/QrPass";
import { useToast } from "../components/Toast";
import { useBooking } from "../BookingContext";

export default function MyBooking() {
  return (
    <section className="band page">
      <div className="wrap narrow">
        <h1>My bookings</h1>
        <CustomerGate>{(ctx) => <List ctx={ctx} />}</CustomerGate>
      </div>
    </section>
  );
}

function List({ ctx }) {
  const toast = useToast();
  const { open } = useBooking();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [openRef, setOpenRef] = useState(null);
  const [confirming, setConfirming] = useState(null);

  const load = useCallback(() => {
    fetchMine().then((l) => { setList(l); setError(""); }).catch((e) => setError(friendlyError(e)));
  }, []);
  useEffect(load, [load]);
  useLive(load);

  const cancel = async (ref) => {
    try {
      await cancelBooking(ref);
      toast("Booking cancelled");
      setConfirming(null);
      load();
    } catch (e) {
      toast(friendlyError(e));
    }
  };

  const upcoming = (list || []).filter((b) => b.status === "Pending" || b.status === "Confirmed");
  const past = (list || []).filter((b) => !upcoming.includes(b));

  const Item = (b) => (
    <article key={b.ref} className={"booking" + (openRef === b.ref ? " open" : "")}>
      <button className="booking-head" onClick={() => setOpenRef(openRef === b.ref ? null : b.ref)} aria-expanded={openRef === b.ref}>
        <span>
          <b>{shortDate(b.date)}, {t12(b.time)}</b>
          <small>{serviceNames(b.services)} · {barberName(b.barber)}</small>
        </span>
        <StatusPill status={b.status} />
      </button>
      {openRef === b.ref && (
        <div className="booking-body">
          {(b.status === "Pending" || b.status === "Confirmed" || b.status === "Checked in") && <QrPass booking={b} />}
          {cancellable(b) && (
            confirming === b.ref ? (
              <div className="row-btns"><button className="btn danger sm" onClick={() => cancel(b.ref)}>Yes, cancel it</button><button className="btn line sm" onClick={() => setConfirming(null)}>Keep it</button></div>
            ) : (
              <button className="text-link" onClick={() => setConfirming(b.ref)}>Cancel this booking</button>
            )
          )}
        </div>
      )}
    </article>
  );

  return (
    <>
      <div className="who"><span>{ctx.label}</span>{ctx.signOut && <button className="text-link" onClick={ctx.signOut}>Sign out</button>}</div>
      {error && <p className="err">{error}</p>}
      {!list && !error ? (
        <p className="sub">Loading…</p>
      ) : !list?.length ? (
        <div className="empty">
          <p>No bookings yet.</p>
          <button className="btn solid" onClick={() => open()}>Book an appointment</button>
        </div>
      ) : (
        <>
          {upcoming.length > 0 && <p className="label">Upcoming</p>}
          <div className="bookings">{upcoming.map(Item)}</div>
          {past.length > 0 && <p className="label">Past and cancelled</p>}
          <div className="bookings">{past.map(Item)}</div>
        </>
      )}
    </>
  );
}
