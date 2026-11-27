import { WEEKDAYS } from "../config";
import { peso, t12, groupServices } from "../lib/format";
import { useContent } from "../lib/content";
import { useBooking } from "../BookingContext";
import { HeroArt, PoleIcon, BarberPhoto } from "./Art";

export function hoursText(shop) {
  const closed = shop.closed_days || [];
  const days = closed.length ? `Closed ${closed.map((d) => WEEKDAYS[d]).join(", ")}` : "Open daily";
  return `${days} · ${t12(shop.open_hour)} – ${t12(shop.close_hour)}`;
}
export const mapUrl = (address) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(address);

export function Navbar({ view }) {
  const { open } = useBooking();
  const { shop } = useContent().content;
  const links = [["#services", "Services"], ["#barbers", "Barbers"], ["#visit", "Visit"], ["#my-booking", "My booking"]];
  return (
    <nav className="nav">
      <div className="wrap nav-in">
        <a className="logo" href="#top"><PoleIcon /> <span>{shop.name}</span></a>
        <div className="nav-links">
          {links.map(([href, label]) => (
            <a key={href} href={href} className={view === href.slice(1) ? "on" : ""}>{label}</a>
          ))}
        </div>
        <button className="btn solid sm nav-book" onClick={() => open()}>Book</button>
      </div>
    </nav>
  );
}

const ICONS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  services: "M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm0 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm2.2-6.8L20 18M9.2 16.8L20 6",
  booking: "M5 4h14v16H5zM9 8h2v2H9zm4 0h2v2h-2zm-4 4h2v2H9zm4 4h2v-4h-2",
  visit: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
};

// Phone-only tab bar fixed to the bottom of the screen
export function BottomNav({ view }) {
  const { open } = useBooking();
  const tabs = [["top", "Home", "home"], ["services", "Services", "services"], null, ["my-booking", "My booking", "booking"], ["visit", "Visit", "visit"]];
  const active = (id) => (id === "top" ? !view || view === "top" : view === id);
  return (
    <nav className="tabbar" aria-label="Quick navigation">
      {tabs.map((t) =>
        t ? (
          <a key={t[0]} href={"#" + t[0]} className={active(t[0]) ? "on" : ""}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[t[2]]} /></svg>
            <span>{t[1]}</span>
          </a>
        ) : (
          <button key="book" className="tab-book" onClick={() => open()}>
            <span className="tab-plus" aria-hidden="true">+</span>
            <span>Book</span>
          </button>
        )
      )}
    </nav>
  );
}

export function Hero() {
  const { open } = useBooking();
  const { shop } = useContent().content;
  return (
    <header className="band hero" id="top">
      <div className="wrap hero-in">
        <div className="hero-text">
          <h1>{shop.hero_title}</h1>
          <p>{shop.hero_text}</p>
          <div className="row-btns">
            <button className="btn solid big" onClick={() => open()}>Book an appointment</button>
            <a className="btn line big" href="#services">See prices</a>
          </div>
          <p className="hero-meta">{hoursText(shop)} · {shop.address}</p>
        </div>
        <div className="hero-art"><HeroArt /></div>
      </div>
    </header>
  );
}

export function Services() {
  const { open } = useBooking();
  const groups = groupServices(useContent().content.services.filter((x) => x.active));
  return (
    <section className="band" id="services">
      <div className="wrap">
        <div className="sec-head">
          <h2>Services</h2>
          <p>Every haircut includes a neck shave and styling.</p>
        </div>
        <div className="menu">
          {groups.map((g) => (
            <div key={g.name} className="menu-group">
              <h3>{g.name}</h3>
              {g.items.map((it) => (
                <button key={it.id} className="menu-row" onClick={() => open({ service: it.id })}>
                  <span><b>{it.name}</b>{it.description && <small>{it.description}</small>}</span>
                  <span className="price">{peso(it.price)}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
        <p className="hint">Tap a service to book it.</p>
      </div>
    </section>
  );
}

export function Barbers() {
  const { open } = useBooking();
  const barbers = useContent().content.barbers.filter((b) => b.active);
  if (!barbers.length) return null;
  return (
    <section className="band soft" id="barbers">
      <div className="wrap">
        <div className="sec-head">
          <h2>Barbers</h2>
          <p>Choose someone you know, or take the first one free.</p>
        </div>
        <div className="crew">
          {barbers.map((b) => (
            <article key={b.id} className="barber">
              <div className="barber-pic"><BarberPhoto b={b} /></div>
              <h3>{b.name}</h3>
              <p>{[b.role, b.specialty].filter(Boolean).join(" · ")}</p>
              <button className="btn line sm" onClick={() => open({ barber: b.id })}>Book with {b.name.split(" ")[0]}</button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Visit() {
  const { shop } = useContent().content;
  return (
    <section className="band" id="visit">
      <div className="wrap visit">
        <div>
          <h2>Visit us</h2>
          <p className="big-line">{shop.address}</p>
          <a className="text-link" href={mapUrl(shop.address)} target="_blank" rel="noreferrer">Open in Google Maps</a>
        </div>
        <dl className="facts">
          <div><dt>Hours</dt><dd>{hoursText(shop)}</dd></div>
          {shop.phone && <div><dt>Phone</dt><dd>{shop.phone}</dd></div>}
          {shop.email && <div><dt>Email</dt><dd>{shop.email}</dd></div>}
        </dl>
        <div>
          {shop.policy?.length > 0 && <>
            <h3>Good to know</h3>
            <ul className="policy">{shop.policy.map((p) => <li key={p}>{p}</li>)}</ul>
          </>}
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  const { shop } = useContent().content;
  return (
    <footer className="band footer">
      <div className="wrap foot-in">
        <div className="logo"><PoleIcon /> <span>{shop.name}</span></div>
        <div className="foot-links">
          <a href="#services">Services</a>
          <a href="#barbers">Barbers</a>
          <a href="#my-booking">My booking</a>
          <a href="#dashboard">Shop dashboard</a>
        </div>
        <p>© 2026 {shop.name}</p>
      </div>
    </footer>
  );
}
