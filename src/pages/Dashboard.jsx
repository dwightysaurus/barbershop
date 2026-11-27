import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { fetchAll, findByRef, setStatus, useLive, friendlyError } from "../lib/api";
import { manilaNow } from "../lib/slots";
import { barberName, serviceNames, shortDate, t12 } from "../lib/format";
import { AdminGate } from "../components/Gates";
import { StatusPill } from "../components/QrPass";
import { useToast } from "../components/Toast";
import { ManageBarbers, ManageServices, ShopInfo } from "./admin/Manage";

const TABS = [
  ["bookings", "Bookings"],
  ["barbers", "Barbers"],
  ["services", "Services"],
  ["shop", "Shop info"],
];

export default function Dashboard() {
  return (
    <section className="band page">
      <div className="wrap">
        <h1>Shop dashboard</h1>
        <AdminGate>{(ctx) => <Admin ctx={ctx} />}</AdminGate>
      </div>
    </section>
  );
}

function Admin({ ctx }) {
  const [tab, setTab] = useState("bookings");
  return (
    <>
      <div className="who"><span>{ctx.label}</span>{ctx.signOut && <button className="text-link" onClick={ctx.signOut}>Sign out</button>}</div>
      <nav className="admin-tabs" aria-label="Dashboard sections">
        {TABS.map(([id, label]) => (
          <button key={id} className={tab === id ? "sel" : ""} aria-current={tab === id ? "page" : undefined} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>
      {tab === "bookings" && <Board />}
      {tab === "barbers" && <ManageBarbers />}
      {tab === "services" && <ManageServices />}
      {tab === "shop" && <ShopInfo />}
    </>
  );
}

// Reads a QR from an image or video frame
function decode(source, w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(source, 0, 0, w, h);
  return jsQR(g.getImageData(0, 0, w, h).data, w, h)?.data;
}

const FILTERS = [
  ["upcoming", "Upcoming"],
  ["pending", "Needs confirming"],
  ["all", "All"],
];

function Board() {
  const toast = useToast();
  const [list, setList] = useState([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("upcoming");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [camera, setCamera] = useState(false);
  const video = useRef(null);

  const load = useCallback(() => {
    fetchAll().then((l) => { setList(l); setError(""); }).catch((e) => setError(friendlyError(e)));
  }, []);
  useEffect(load, [load]);
  useLive(load);

  const today = manilaNow().date;
  const live = (b) => b.status === "Pending" || b.status === "Confirmed";
  const rows = list.filter((b) =>
    filter === "pending" ? b.status === "Pending" : filter === "upcoming" ? b.date >= today && live(b) : true
  );
  const todayCount = list.filter((b) => b.date === today && (live(b) || b.status === "Checked in")).length;
  const pendingCount = list.filter((b) => b.status === "Pending").length;

  const change = async (ref, status, note) => {
    try {
      await setStatus(ref, status);
      toast(note || `${ref} · ${status}`);
      load();
    } catch (e) {
      toast(friendlyError(e));
    }
  };

  const checkIn = async (text) => {
    try {
      const b = await findByRef(text);
      if (!b) return setMsg("No booking found with that code.");
      if (b.status === "Checked in") return setMsg(`${b.name} is already checked in.`);
      if (!live(b)) return setMsg(`This booking was ${b.status.toLowerCase()}.`);
      setMsg("");
      setCode("");
      change(b.ref, "Checked in", `${b.name} checked in`);
    } catch (e) {
      setMsg(friendlyError(e));
    }
  };

  const onFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1200 / Math.max(img.width, img.height));
      const text = decode(img, Math.round(img.width * k), Math.round(img.height * k));
      URL.revokeObjectURL(img.src);
      text ? checkIn(text) : setMsg("Couldn't read a QR in that photo. Try a sharper one.");
    };
    img.src = URL.createObjectURL(f);
  };

  // Live camera scanning (needs HTTPS and camera permission)
  useEffect(() => {
    if (!camera) return;
    let stream, raf, stop = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const v = video.current;
        v.srcObject = stream;
        await v.play();
        const tick = () => {
          if (stop) return;
          const text = v.videoWidth && decode(v, v.videoWidth, v.videoHeight);
          if (text && /BK-[A-Z0-9]{5}/.test(text)) {
            checkIn(text);
            setCamera(false);
            return;
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        setMsg("Camera isn't available here. Upload a photo of the QR instead.");
        setCamera(false);
      }
    })();
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {error && <p className="err">{error}</p>}

      <div className="dash-grid">
        <div className="stats">
          <div><b>{todayCount}</b><span>Today</span></div>
          <div><b>{pendingCount}</b><span>To confirm</span></div>
        </div>
        <div className="checkin">
          <p className="label">Check in a client</p>
          {camera && <video ref={video} className="cam" muted playsInline />}
          <div className="code-row">
            <input type="text" placeholder="BK-XXXXX" aria-label="Booking code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} onKeyDown={(e) => e.key === "Enter" && checkIn(code)} />
            <button className="btn solid" onClick={() => checkIn(code)}>Check in</button>
          </div>
          <div className="row-btns">
            <button className="text-link" onClick={() => { setMsg(""); setCamera(!camera); }}>{camera ? "Stop camera" : "Scan QR with camera"}</button>
            <label className="text-link file-link">Upload QR photo<input type="file" accept="image/*" onChange={onFile} /></label>
          </div>
          {msg && <p className="err">{msg}</p>}
        </div>
      </div>

      <div className="seg" role="tablist">
        {FILTERS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={filter === id} className={filter === id ? "sel" : ""} onClick={() => setFilter(id)}>{label}</button>
        ))}
      </div>

      <div className="rows">
        {rows.length ? rows.map((b) => (
          <article key={b.ref} className="row-item">
            <div className="row-when"><b>{t12(b.time)}</b><small>{shortDate(b.date)}</small></div>
            <div className="row-main">
              <b>{b.name}{b.sample && <small className="tag">sample</small>}</b>
              <small>{serviceNames(b.services)} · {barberName(b.barber)} · {b.phone}</small>
              {b.notes && <small>“{b.notes}”</small>}
            </div>
            <div className="row-side">
              <StatusPill status={b.status} />
              {b.status === "Pending" && (
                <div className="row-btns">
                  <button className="btn solid sm" onClick={() => change(b.ref, "Confirmed")}>Confirm</button>
                  <button className="btn line sm" onClick={() => change(b.ref, "Declined")}>Decline</button>
                </div>
              )}
              {b.status === "Confirmed" && <button className="btn line sm" onClick={() => change(b.ref, "Checked in", `${b.name} checked in`)}>Check in</button>}
            </div>
          </article>
        )) : <p className="empty">Nothing here.</p>}
      </div>
    </>
  );
}
