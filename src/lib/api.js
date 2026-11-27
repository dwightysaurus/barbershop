import { useEffect } from "react";
import { DEFAULT_CONTENT } from "../config";
import { supabase, configured, friendlyError } from "./supabase";
import { getContent } from "./content";
import { squarePhoto } from "./image";

/*
  SUPABASE DATA LAYER
  Same functions as the demo version's api.js, but every booking is stored in
  Supabase (table public.bookings). Who can see and change what is enforced by
  the database rules in supabase/schema.sql.
*/

export { friendlyError };
export const IS_DEMO = false;
const COLUMNS = "ref,name,email,phone,barber,services,date,time,notes,status,created_at";

function need() {
  if (!configured) throw new Error("not_configured");
}

/* ── shop content ─────────────────────────────────────────── */

const SHOP_COLS = "name,tagline,hero_title,hero_text,address,phone,email,open_hour,close_hour,closed_days,policy";
const SVC_COLS = "id,category,name,description,price,active,sort";
const BARBER_COLS = "id,name,role,specialty,photo_url,active,sort";

// Everything the website shows. Visitors get active items; admins also get hidden ones.
export async function fetchContent() {
  if (!configured) return DEFAULT_CONTENT; // show sample content until keys are added
  const [shop, services, barbers] = await Promise.all([
    supabase.from("shop_settings").select(SHOP_COLS).eq("id", 1).maybeSingle(),
    supabase.from("services").select(SVC_COLS).order("sort").order("name"),
    supabase.from("barbers").select(BARBER_COLS).order("sort").order("name"),
  ]);
  for (const r of [shop, services, barbers]) if (r.error) throw r.error;
  return { shop: shop.data || {}, services: services.data, barbers: barbers.data };
}

export async function saveShop(shop) {
  need();
  const { error } = await supabase.from("shop_settings").update(shop).eq("id", 1);
  if (error) throw error;
}

const nextSort = (list) => Math.max(0, ...list.map((x) => x.sort ?? 0)) + 1;

async function upsert(table, item, list) {
  need();
  const { id, ...fields } = item;
  const q = id
    ? supabase.from(table).update(fields).eq("id", id)
    : supabase.from(table).insert({ sort: nextSort(list), ...fields });
  const { error } = await q;
  if (error) throw error;
}

async function remove(table, id) {
  need();
  const { error } = await supabase.from(table).delete().eq("id", id);
  if (error) throw error;
}

export const saveService = (s) => upsert("services", s, getContent().services);
export const deleteService = (id) => remove("services", id);
export const saveBarber = (b) => upsert("barbers", b, getContent().barbers);
export const deleteBarber = (id) => remove("barbers", id);

// Uploads a square, compressed photo to Supabase Storage and returns its public link
export async function uploadPhoto(file) {
  need();
  const blob = await squarePhoto(file, 480);
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await supabase.storage.from("barber-photos").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return supabase.storage.from("barber-photos").getPublicUrl(path).data.publicUrl;
}

/* ── bookings ─────────────────────────────────────────────── */

// Booked times for one day → Set of "barberId|hour" (no names, safe for anyone)
export async function fetchTaken(date) {
  need();
  const { data, error } = await supabase.rpc("taken_slots", { p_date: date });
  if (error) throw error;
  return new Set(data.map((r) => `${r.barber}|${r.time}`));
}

export async function createBooking(fields) {
  need();
  const { data, error } = await supabase.from("bookings").insert(fields).select(COLUMNS).single();
  if (error) throw error;
  return data;
}

// The signed-in customer's own bookings, newest first
export async function fetchMine() {
  need();
  const { data: s } = await supabase.auth.getSession();
  const uid = s.session?.user?.id;
  if (!uid) return [];
  const { data, error } = await supabase.from("bookings").select(COLUMNS).eq("user_id", uid)
    .order("date", { ascending: false }).order("time", { ascending: false });
  if (error) throw error;
  return data;
}

export async function cancelBooking(ref) {
  need();
  const { error } = await supabase.rpc("cancel_booking", { p_ref: ref });
  if (error) throw error;
}

// Admin: bookings from a week ago onwards
export async function fetchAll() {
  need();
  const d = new Date();
  d.setDate(d.getDate() - 7);
  const { data, error } = await supabase.from("bookings").select(COLUMNS)
    .gte("date", d.toISOString().slice(0, 10)).order("date").order("time");
  if (error) throw error;
  return data;
}

export async function findByRef(code) {
  need();
  const m = String(code || "").toUpperCase().match(/BK-[A-Z0-9]{5}/);
  if (!m) return null;
  const { data, error } = await supabase.from("bookings").select(COLUMNS).eq("ref", m[0]).maybeSingle();
  if (error) throw error;
  return data;
}

export async function setStatus(ref, status) {
  need();
  const { data, error } = await supabase.from("bookings").update({ status }).eq("ref", ref).select(COLUMNS).single();
  if (error) throw error;
  return data;
}

// Calls onChange whenever a booking this user can see is added or changed
export function useLive(onChange) {
  useEffect(() => {
    if (!configured) return;
    const ch = supabase
      .channel("bookings-" + Math.random().toString(36).slice(2))
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, () => onChange())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [onChange]);
}
