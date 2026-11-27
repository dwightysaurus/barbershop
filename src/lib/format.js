import { getContent } from "./content";

export const peso = (n) => "₱" + Number(n || 0).toLocaleString("en-PH");

export const t12 = (h) => `${((h + 11) % 12) + 1}:00 ${h < 12 ? "AM" : "PM"}`;

export const longDate = (s) =>
  new Date(s + "T00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

export const shortDate = (s) =>
  new Date(s + "T00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

// Lookups read the live content, hidden items included, so old bookings
// still show the right names after a service or barber is hidden.
export const svcById = (id) => getContent().services.find((s) => s.id === id);
export const barberById = (id) => getContent().barbers.find((b) => b.id === id);

export const barberName = (id) => (id === "any" ? "Any available barber" : barberById(id)?.name ?? "Removed barber");
export const serviceNames = (ids = []) => ids.map((id) => svcById(id)?.name ?? "Removed service").join(", ");
export const totalOf = (ids = []) => ids.reduce((sum, id) => sum + (svcById(id)?.price ?? 0), 0);

export const initials = (name = "") =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";

// Services grouped by category, in their saved order
export function groupServices(list) {
  const groups = [];
  for (const s of list) {
    let g = groups.find((x) => x.name === s.category);
    if (!g) groups.push((g = { name: s.category || "Other", items: [] }));
    g.items.push(s);
  }
  return groups;
}
