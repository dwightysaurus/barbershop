import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { ContentProvider, useContent } from "./lib/content";
import { BookingContext } from "./BookingContext";
import { ToastProvider } from "./components/Toast";
import { ArtDefs } from "./components/Art";
import BookingModal from "./components/BookingModal";
import { Navbar, BottomNav, Hero, Services, Barbers, Visit, Footer } from "./components/Sections";
import MyBooking from "./pages/MyBooking";
import Dashboard from "./pages/Dashboard";

// #my-booking and #dashboard are their own pages. #book opens the booking
// popup (handy as a link on Facebook). Any other hash scrolls the home page.
const PAGES = { "my-booking": MyBooking, dashboard: Dashboard };
const readHash = () => decodeURIComponent(location.hash.slice(1));

export default function App() {
  return (
    <ContentProvider>
      <Site />
    </ContentProvider>
  );
}

function Site() {
  const { content, ready } = useContent();
  const [hash, setHash] = useState(readHash);
  const [modal, setModal] = useState(() => (readHash() === "book" ? {} : null));

  useEffect(() => {
    document.title = content.shop.name;
  }, [content.shop.name]);

  useEffect(() => {
    const on = () => {
      const h = readHash();
      setHash(h);
      if (h === "book") setModal({});
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  const Page = PAGES[hash];

  useLayoutEffect(() => {
    if (Page) window.scrollTo(0, 0);
    else if (hash && hash !== "book") document.getElementById(hash)?.scrollIntoView();
  }, [hash, Page]);

  const open = useCallback((preset = {}) => setModal(preset), []);
  const close = useCallback(() => {
    setModal(null);
    if (readHash() === "book") history.replaceState(null, "", location.pathname + location.search);
  }, []);
  const ctx = useMemo(() => ({ open, close }), [open, close]);

  if (!ready) return <div className="boot" aria-label="Loading" />;

  return (
    <ToastProvider>
      <BookingContext.Provider value={ctx}>
        <ArtDefs />
        <Navbar view={hash} />
        <main>
          {Page ? <Page /> : (
            <>
              <Hero />
              <Services />
              <Barbers />
              <Visit />
            </>
          )}
        </main>
        <Footer />
        <BottomNav view={hash} />
        {modal && <BookingModal preset={modal} onClose={close} />}
      </BookingContext.Provider>
    </ToastProvider>
  );
}
