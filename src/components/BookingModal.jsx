import { useEffect } from "react";
import BookingFlow from "./BookingFlow";

export default function BookingModal({ preset, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.classList.add("locked");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("locked");
    };
  }, [onClose]);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Book an appointment">
        <header className="modal-head">
          <h2>Book an appointment</h2>
          <button className="x" aria-label="Close" onClick={onClose}>×</button>
        </header>
        <div className="modal-body">
          <BookingFlow preset={preset} onFinish={onClose} />
        </div>
      </div>
    </div>
  );
}
