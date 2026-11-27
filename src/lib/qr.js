import QRCode from "qrcode";
import { getContent } from "./content";
import { barberName, serviceNames, longDate, shortDate, t12 } from "./format";

// The text inside the QR. Any phone camera can read it; the dashboard
// pulls the BK-XXXXX code out of it to check the client in.
export const qrText = (b) =>
  [
    `${getContent().shop.name} appointment`,
    `Code: ${b.ref}`,
    `Name: ${b.name}`,
    `Barber: ${barberName(b.barber)}`,
    `Service: ${serviceNames(b.services)}`,
    `When: ${longDate(b.date)}, ${t12(b.time)}`,
  ].join("\n");

export const qrDataUrl = (b) =>
  QRCode.toDataURL(qrText(b), { errorCorrectionLevel: "M", margin: 1, width: 480, color: { dark: "#141414", light: "#ffffff" } });

// A phone-sized appointment pass (PNG) with the QR and details
export async function passBlob(b) {
  const qr = QRCode.create(qrText(b), { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const W = 640, H = 940;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  try { await document.fonts?.ready; } catch { /* ignore */ }
  const font = (w, s) => `${w} ${s}px Figtree, system-ui, sans-serif`;

  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#141414";
  g.font = font(800, 34); g.fillText(getContent().shop.name, 48, 76);
  g.fillStyle = "#6e6e73"; g.font = font(500, 22); g.fillText("Appointment pass", 48, 110);
  g.fillStyle = "#e6e6e6"; g.fillRect(48, 136, W - 96, 2);

  const cell = Math.floor(380 / n), off = (W - cell * n) / 2;
  g.fillStyle = "#141414";
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.modules.get(r, k)) g.fillRect(off + k * cell, 176 + r * cell, cell, cell);

  let y = 176 + cell * n + 70;
  g.textAlign = "center"; g.font = font(800, 48); g.fillText(b.ref, W / 2, y);
  g.textAlign = "left"; y += 56;
  const rows = [["Name", b.name], ["Barber", barberName(b.barber)], ["Service", serviceNames(b.services)], ["When", `${shortDate(b.date)}, ${t12(b.time)}`]];
  for (const [k, v] of rows) {
    g.fillStyle = "#6e6e73"; g.font = font(500, 22); g.fillText(k, 48, y);
    g.fillStyle = "#141414"; g.font = font(600, 22);
    let s = String(v ?? ""); const full = s;
    while (g.measureText(s).width > 400 && s.length > 4) s = s.slice(0, -2);
    g.fillText(s === full ? s : s + "…", 180, y);
    y += 38;
  }
  g.fillStyle = "#6e6e73"; g.font = font(500, 19);
  g.fillText("Show this QR at the counter to check in.", 48, H - 36);
  return new Promise((res) => c.toBlob(res, "image/png"));
}
