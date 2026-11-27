import { getContent } from "./content";

// Shop clock is Philippine time, wherever the customer is.
export function manilaNow() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date())
      .map((x) => [x.type, x.value])
  );
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

// Next n days as YYYY-MM-DD
export function nextDays(n = 14) {
  const [y, m, d] = manilaNow().date.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));
}

export const weekday = (date) => new Date(date + "T00:00Z").getUTCDay();
export const isClosed = (date) => (getContent().shop.closed_days || []).includes(weekday(date));

// Bookable hours, from the shop's opening hours
export function slots() {
  const { open_hour, close_hour } = getContent().shop;
  return Array.from({ length: Math.max(0, close_hour - open_hour) }, (_, i) => open_hour + i);
}

export const activeBarbers = () => getContent().barbers.filter((b) => b.active);

const isPast = (date, hour) => {
  const now = manilaNow();
  return date < now.date || (date === now.date && hour <= now.hour);
};

// taken = Set of "barberId|hour" for one day
export function isFree(taken, barberId, date, hour) {
  if (isPast(date, hour) || isClosed(date)) return false;
  const free = (id) => !taken.has(`${id}|${hour}`);
  return barberId === "any" ? activeBarbers().some((b) => free(b.id)) : free(barberId);
}

export const pickFreeBarber = (taken, hour) => activeBarbers().find((b) => !taken.has(`${b.id}|${hour}`))?.id;

// Customers can cancel until 2 hours before their slot
export function cancellable(b) {
  if (!["Pending", "Confirmed"].includes(b.status)) return false;
  const now = manilaNow();
  return b.date > now.date || (b.date === now.date && b.time - 2 > now.hour);
}
