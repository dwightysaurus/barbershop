// ─────────────────────────────────────────────────────────────
//  STARTING CONTENT
//  The shop owner edits all of this from the Shop dashboard
//  (#dashboard → Shop info / Services / Barbers). These values are only
//  the starting point the first time the site runs.
// ─────────────────────────────────────────────────────────────

export const DEFAULT_CONTENT = {
  shop: {
    name: "Barbershop",
    tagline: "Clean cuts and proper grooming, by appointment or walk-in.",
    hero_title: "Book your next haircut in a minute.",
    hero_text: "Pick a service, a barber and a time. You'll get a QR pass to show at the counter.",
    address: "123 Rizal Street, Poblacion, Your City",
    phone: "0917 123 4567",
    email: "hello@yourbarbershop.ph",
    open_hour: 10, // 24-hour clock
    close_hour: 20,
    closed_days: [], // 0 = Sunday … 6 = Saturday
    policy: [
      "Arrive 10 minutes early. Slots are held for 10 minutes.",
      "Cancel for free up to 2 hours before your time.",
      "Show your QR pass at the counter to check in.",
    ],
  },
  services: [
    { id: "mens", category: "Haircuts", name: "Men's Haircut", description: "Cut, neck shave and styling", price: 200, active: true, sort: 1 },
    { id: "prem", category: "Haircuts", name: "Premium Haircut", description: "Adds shampoo and hot towel", price: 350, active: true, sort: 2 },
    { id: "kids", category: "Haircuts", name: "Kid's Haircut", description: "7 years old and below", price: 180, active: true, sort: 3 },
    { id: "beard", category: "Beard & shave", name: "Beard Trim", description: "Shape-up with a straight razor", price: 150, active: true, sort: 4 },
    { id: "shave", category: "Beard & shave", name: "Hot Towel Shave", description: "Hot towel, lather and razor", price: 200, active: true, sort: 5 },
    { id: "combo", category: "Packages", name: "Haircut + Shave", description: "Men's haircut and hot towel shave", price: 400, active: true, sort: 6 },
    { id: "signature", category: "Packages", name: "Signature Package", description: "Premium cut, shave, scalp treatment, massage", price: 1000, active: true, sort: 7 },
    { id: "color", category: "Color", name: "Hair Color", description: "Price may vary by hair length", price: 700, active: true, sort: 8 },
  ],
  barbers: [
    { id: "ken", name: "Ken Zoda", role: "Senior barber", specialty: "Fades and textured crops", photo_url: "", active: true, sort: 1 },
    { id: "marco", name: "Marco Reyes", role: "Master barber", specialty: "Classic cuts and shaves", photo_url: "", active: true, sort: 2 },
    { id: "jun", name: "Jun Dela Cruz", role: "Barber", specialty: "Kids cuts and designs", photo_url: "", active: true, sort: 3 },
    { id: "paolo", name: "Paolo Santos", role: "Barber", specialty: "Color and styling", photo_url: "", active: true, sort: 4 },
  ],
};

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
