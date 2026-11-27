import { createClient } from "@supabase/supabase-js";

// Values come from the .env file (see .env.example and README).
const url = import.meta.env.VITE_SUPABASE_URL;
// The publishable key (sb_publishable_…) or, on older projects, the anon key
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

// Email codes for customers. Off while testing: customers book without a code
// (Supabase anonymous sign-in). Set VITE_EMAIL_CODES=on in .env once your
// email sender (SMTP) is set up.
export const EMAIL_CODES = String(import.meta.env.VITE_EMAIL_CODES || "off").toLowerCase() === "on";

export const configured = Boolean(url && key && !url.includes("YOUR-PROJECT"));

export const supabase = configured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

// Turns Supabase/Postgres errors into messages a customer can understand
export function friendlyError(error) {
  if (!error) return "";
  const msg = error.message || String(error);
  if (msg === "slot_taken") return "Sorry, that time was just taken. Please pick another.";
  if (!configured || msg === "not_configured") return "The booking system isn't connected yet. Add your Supabase keys to the .env file.";
  if (error.code === "23505" && msg.includes("bookings_slot_unique")) return "Sorry, that slot was just taken. Please pick another time.";
  if (/anonymous sign-ins are disabled/i.test(msg)) return "Booking without email is turned off in Supabase. Turn on \"Allow anonymous sign-ins\" (README, step 4).";
  if (/invalid login credentials/i.test(msg)) return "Wrong email or password.";
  if (/email not confirmed/i.test(msg)) return "This account isn't confirmed. In Supabase, re-create the user with \"Auto Confirm User\" ticked.";
  if (/Bucket not found/i.test(msg)) return "Photo storage isn't set up yet. Run the latest supabase/schema.sql.";
  if (/exceeded the maximum allowed size|Payload too large/i.test(msg)) return "That photo is too large. Try another one.";
  if (error.code === "42501" || msg.includes("row-level security")) return "You don't have permission to do that. Try signing in again.";
  if (/rate limit|only request this after/i.test(msg)) return "Please wait a minute before asking for another code.";
  if (/not authorized/i.test(msg)) return "This email can't receive codes yet. The shop needs to set up its email sender (see README, step 4).";
  if (/expired|invalid/i.test(msg) && /token|otp/i.test(msg)) return "That code is wrong or has expired. Check it or send a new one.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Can't reach the booking server. Check your internet connection.";
  return msg;
}
