import { useState } from "react";
import { WEEKDAYS } from "../../config";
import { saveShop, saveService, deleteService, saveBarber, deleteBarber, uploadPhoto, friendlyError } from "../../lib/api";
import { useContent } from "../../lib/content";
import { peso, t12, groupServices } from "../../lib/format";
import { BarberPhoto } from "../../components/Art";
import { useToast } from "../../components/Toast";

// Runs a save, shows "Saved" or the error, then refreshes the site content
function useSaver() {
  const toast = useToast();
  const { reload } = useContent();
  const [busy, setBusy] = useState(false);
  const run = async (fn, okMsg = "Saved") => {
    setBusy(true);
    try {
      await fn();
      await reload();
      toast(okMsg);
      return true;
    } catch (e) {
      toast(friendlyError(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [busy, run];
}

// Move an item up or down, then renumber the list 1, 2, 3…
async function move(list, i, dir, save) {
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  const order = [...list];
  [order[i], order[j]] = [order[j], order[i]];
  for (let k = 0; k < order.length; k++) if (order[k].sort !== k + 1) await save({ id: order[k].id, sort: k + 1 });
}

function Arrows({ i, n, onMove, busy }) {
  return (
    <span className="arrows">
      <button className="icon-btn" aria-label="Move up" disabled={busy || i === 0} onClick={() => onMove(-1)}>↑</button>
      <button className="icon-btn" aria-label="Move down" disabled={busy || i === n - 1} onClick={() => onMove(1)}>↓</button>
    </span>
  );
}

function DeleteLink({ what, onDelete }) {
  const [sure, setSure] = useState(false);
  return sure ? (
    <span className="row-btns">
      <span className="sub">Delete this {what}? Hiding keeps it for old bookings.</span>
      <button className="btn danger sm" onClick={onDelete}>Delete</button>
      <button className="btn line sm" onClick={() => setSure(false)}>Keep</button>
    </span>
  ) : (
    <button className="text-link danger-link" onClick={() => setSure(true)}>Delete {what}</button>
  );
}

/* ── Barbers ─────────────────────────────────────────────── */

export function ManageBarbers() {
  const { barbers } = useContent().content;
  const [editing, setEditing] = useState(null); // barber object, or {} for new
  const [busy, run] = useSaver();

  return (
    <div className="manage">
      <div className="manage-head">
        <p className="sub">{barbers.length} barber{barbers.length === 1 ? "" : "s"}. Hidden barbers can't be booked but stay on old bookings.</p>
        {!editing && <button className="btn solid" onClick={() => setEditing({ active: true })}>Add barber</button>}
      </div>
      {editing && !editing.id && <BarberForm initial={editing} busy={busy} run={run} onDone={() => setEditing(null)} />}
      <div className="mlist">
        {barbers.map((b, i) =>
          editing?.id === b.id ? (
            <BarberForm key={b.id} initial={b} busy={busy} run={run} onDone={() => setEditing(null)} />
          ) : (
            <div key={b.id} className={"mrow" + (b.active ? "" : " off")}>
              <BarberPhoto b={b} className="sm" />
              <div className="mrow-main"><b>{b.name}</b><small>{[b.role, b.specialty].filter(Boolean).join(" · ")}</small></div>
              {!b.active && <span className="pill">Hidden</span>}
              <Arrows i={i} n={barbers.length} busy={busy} onMove={(d) => run(() => move(barbers, i, d, saveBarber), "Order saved")} />
              <button className="btn line sm" onClick={() => setEditing(b)}>Edit</button>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function BarberForm({ initial, busy, run, onDone }) {
  const [f, setF] = useState({ name: "", role: "", specialty: "", photo_url: "", active: true, ...initial });
  const [photoBusy, setPhotoBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoBusy(true);
    setErr("");
    try {
      set({ photo_url: await uploadPhoto(file) });
    } catch (x) {
      setErr(friendlyError(x));
    } finally {
      setPhotoBusy(false);
    }
  };

  const save = async () => {
    if (!f.name.trim()) return setErr("Please enter a name.");
    const { id, name, role, specialty, photo_url, active } = f;
    if (await run(() => saveBarber({ ...(id ? { id } : {}), name: name.trim(), role: role.trim(), specialty: specialty.trim(), photo_url, active }))) onDone();
  };

  return (
    <div className="mform">
      <p className="label">{f.id ? "Edit barber" : "New barber"}</p>
      <div className="photo-edit">
        <BarberPhoto b={f} className="lg" />
        <div className="row-btns">
          <label className="btn line sm file-btn">{photoBusy ? "Uploading…" : f.photo_url ? "Change photo" : "Upload photo"}<input type="file" accept="image/*" onChange={pick} disabled={photoBusy} /></label>
          {f.photo_url && <button className="text-link" onClick={() => set({ photo_url: "" })}>Remove photo</button>}
        </div>
      </div>
      <div className="form">
        <label htmlFor="b-name">Name</label>
        <input id="b-name" type="text" maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <label htmlFor="b-role">Role <small>e.g. Senior barber</small></label>
        <input id="b-role" type="text" maxLength={60} value={f.role} onChange={(e) => set({ role: e.target.value })} />
        <label htmlFor="b-spec">Specialty <small>optional</small></label>
        <input id="b-spec" type="text" maxLength={80} value={f.specialty} onChange={(e) => set({ specialty: e.target.value })} />
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => set({ active: e.target.checked })} /><span>Show on website and allow bookings</span></label>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="mform-foot">
        <div className="row-btns">
          <button className="btn solid" disabled={busy || photoBusy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
          <button className="btn line" onClick={onDone}>Cancel</button>
        </div>
        {f.id && <DeleteLink what="barber" onDelete={async () => (await run(() => deleteBarber(f.id), "Barber deleted")) && onDone()} />}
      </div>
    </div>
  );
}

/* ── Services ────────────────────────────────────────────── */

export function ManageServices() {
  const { services } = useContent().content;
  const [editing, setEditing] = useState(null);
  const [busy, run] = useSaver();
  const categories = [...new Set(services.map((s) => s.category).filter(Boolean))];

  return (
    <div className="manage">
      <div className="manage-head">
        <p className="sub">Prices show on the website and in the booking form.</p>
        {!editing && <button className="btn solid" onClick={() => setEditing({ active: true, category: categories[0] || "" })}>Add service</button>}
      </div>
      {editing && !editing.id && <ServiceForm initial={editing} categories={categories} busy={busy} run={run} onDone={() => setEditing(null)} />}
      {groupServices(services).map((g) => (
        <div key={g.name} className="mgroup">
          <p className="label">{g.name}</p>
          <div className="mlist">
            {g.items.map((s) => {
              const i = services.indexOf(s);
              return editing?.id === s.id ? (
                <ServiceForm key={s.id} initial={s} categories={categories} busy={busy} run={run} onDone={() => setEditing(null)} />
              ) : (
                <div key={s.id} className={"mrow" + (s.active ? "" : " off")}>
                  <div className="mrow-main"><b>{s.name}</b>{s.description && <small>{s.description}</small>}</div>
                  {!s.active && <span className="pill">Hidden</span>}
                  <span className="price">{peso(s.price)}</span>
                  <Arrows i={i} n={services.length} busy={busy} onMove={(d) => run(() => move(services, i, d, saveService), "Order saved")} />
                  <button className="btn line sm" onClick={() => setEditing(s)}>Edit</button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function ServiceForm({ initial, categories, busy, run, onDone }) {
  const [f, setF] = useState({ category: "", name: "", description: "", price: "", active: true, ...initial });
  const [err, setErr] = useState("");
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const save = async () => {
    const price = Number(f.price);
    if (!f.name.trim()) return setErr("Please enter a service name.");
    if (!f.category.trim()) return setErr("Please enter a category, e.g. Haircuts.");
    if (!Number.isFinite(price) || price < 0 || f.price === "") return setErr("Please enter a price.");
    const { id, category, name, description, active } = f;
    if (await run(() => saveService({ ...(id ? { id } : {}), category: category.trim(), name: name.trim(), description: description.trim(), price: Math.round(price), active }))) onDone();
  };

  return (
    <div className="mform">
      <p className="label">{f.id ? "Edit service" : "New service"}</p>
      <div className="form">
        <label htmlFor="s-name">Service name</label>
        <input id="s-name" type="text" maxLength={60} value={f.name} onChange={(e) => set({ name: e.target.value })} />
        <div className="two">
          <div>
            <label htmlFor="s-price">Price (₱)</label>
            <input id="s-price" type="text" inputMode="numeric" value={f.price} onChange={(e) => set({ price: e.target.value.replace(/[^\d]/g, "") })} />
          </div>
          <div>
            <label htmlFor="s-cat">Category</label>
            <input id="s-cat" type="text" list="cats" maxLength={40} value={f.category} onChange={(e) => set({ category: e.target.value })} />
            <datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
        </div>
        <label htmlFor="s-desc">Short description <small>optional</small></label>
        <input id="s-desc" type="text" maxLength={100} value={f.description} onChange={(e) => set({ description: e.target.value })} />
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => set({ active: e.target.checked })} /><span>Show on website and allow bookings</span></label>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="mform-foot">
        <div className="row-btns">
          <button className="btn solid" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
          <button className="btn line" onClick={onDone}>Cancel</button>
        </div>
        {f.id && <DeleteLink what="service" onDelete={async () => (await run(() => deleteService(f.id), "Service deleted")) && onDone()} />}
      </div>
    </div>
  );
}

/* ── Shop info ───────────────────────────────────────────── */

const HOURS = Array.from({ length: 24 }, (_, h) => h);

export function ShopInfo() {
  const { shop } = useContent().content;
  const [f, setF] = useState({ ...shop, policyText: (shop.policy || []).join("\n") });
  const [err, setErr] = useState("");
  const [busy, run] = useSaver();
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const toggleDay = (d) => set({ closed_days: f.closed_days.includes(d) ? f.closed_days.filter((x) => x !== d) : [...f.closed_days, d].sort() });

  const save = async () => {
    if (!f.name.trim()) return setErr("Please enter the shop name.");
    if (Number(f.close_hour) <= Number(f.open_hour)) return setErr("Closing time must be after opening time.");
    if (f.closed_days.length === 7) return setErr("The shop can't be closed every day.");
    setErr("");
    const { policyText, ...rest } = f;
    await run(() => saveShop({
      name: rest.name.trim(), tagline: rest.tagline.trim(), hero_title: rest.hero_title.trim(), hero_text: rest.hero_text.trim(),
      address: rest.address.trim(), phone: rest.phone.trim(), email: rest.email.trim(),
      open_hour: Number(rest.open_hour), close_hour: Number(rest.close_hour), closed_days: rest.closed_days,
      policy: policyText.split("\n").map((x) => x.trim()).filter(Boolean),
    }));
  };

  const field = (id, label, key, props = {}) => (
    <>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="text" value={f[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })} {...props} />
    </>
  );

  return (
    <div className="manage">
      <div className="form shop-form">
        <p className="label">Shop</p>
        {field("sh-name", "Shop name", "name", { maxLength: 40 })}
        {field("sh-tag", "Tagline", "tagline", { maxLength: 120 })}
        <p className="label">Homepage</p>
        {field("sh-ht", "Headline", "hero_title", { maxLength: 80 })}
        <label htmlFor="sh-hx">Text under the headline</label>
        <textarea id="sh-hx" rows={2} maxLength={240} value={f.hero_text} onChange={(e) => set({ hero_text: e.target.value })} />
        <p className="label">Contact</p>
        {field("sh-addr", "Address", "address", { maxLength: 160 })}
        <div className="two">
          <div>{field("sh-ph", "Phone", "phone", { maxLength: 30, inputMode: "tel" })}</div>
          <div>{field("sh-em", "Email", "email", { maxLength: 80, inputMode: "email" })}</div>
        </div>
        <p className="label">Opening hours</p>
        <div className="two">
          <div>
            <label htmlFor="sh-open">Opens</label>
            <select id="sh-open" value={f.open_hour} onChange={(e) => set({ open_hour: Number(e.target.value) })}>{HOURS.map((h) => <option key={h} value={h}>{t12(h)}</option>)}</select>
          </div>
          <div>
            <label htmlFor="sh-close">Closes</label>
            <select id="sh-close" value={f.close_hour} onChange={(e) => set({ close_hour: Number(e.target.value) })}>{HOURS.slice(1).map((h) => <option key={h} value={h}>{t12(h)}</option>)}</select>
          </div>
        </div>
        <p className="sub small">Last booking starts one hour before closing.</p>
        <label>Closed on</label>
        <div className="daypick">
          {WEEKDAYS.map((d, i) => (
            <button key={d} className={f.closed_days.includes(i) ? "sel" : ""} aria-pressed={f.closed_days.includes(i)} onClick={() => toggleDay(i)}>{d}</button>
          ))}
        </div>
        <p className="label">Booking policy</p>
        <label htmlFor="sh-pol">One rule per line</label>
        <textarea id="sh-pol" rows={4} value={f.policyText} onChange={(e) => set({ policyText: e.target.value })} />
      </div>
      {err && <p className="err">{err}</p>}
      <div className="row-btns mt"><button className="btn solid big" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save changes"}</button></div>
    </div>
  );
}
