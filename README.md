# Barbershop booking website: React + Supabase

Same clean one-shop site as the demo version (booking popup, QR pass, shop
dashboard), but bookings are saved in a real **Supabase** database:

- Customers book without email while testing, or verify their email with a code once email sending is set up.
- Every booking reaches the shop dashboard from any phone or computer, live.
- The database blocks double-booking the same barber at the same hour.
- Customers see only their own bookings, and can cancel up to 2 hours before.
- Only emails in the `admins` table can open the dashboard.
- Admins edit barbers (with photos), services, prices, hours and shop info from the
  dashboard. No code changes needed.

---

## Setup (about 15 minutes)

### 1. Create a Supabase project
1. Sign up at <https://supabase.com> and click **New project**.
2. Pick a name, a database password (save it somewhere), and the region closest to
   the Philippines (e.g. **Southeast Asia (Singapore)**).

### 2. Create the tables and security rules
1. In your project open **SQL Editor → New query**.
2. Open `supabase/schema.sql` from this folder, **change the email on the last line**
   to the shop owner's email, paste the whole file, and click **Run**.
   You should see "Success. No rows returned".

### 3. Connect the website
1. In Supabase copy the **Project URL** (Project Settings → Data API, or the **Connect**
   button) and the **Publishable key** (Project Settings → API Keys; it starts with
   `sb_publishable_`). Older projects can use the **anon** key instead.
2. In this folder, copy `.env.example` to a new file named `.env` and paste them in:
   ```
   VITE_SUPABASE_URL=https://abcdefgh.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
   Never put the **secret** key (`sb_secret_…`) or **service_role** key in this file: they skip all security rules.
3. Run the site:
   ```bash
   npm install
   npm run dev
   ```

### 4. Let customers book without email (testing mode)
While you're testing, customers book **without an email code**. Turn this on once:

**Authentication → Sign In / Providers → Allow anonymous sign-ins → ON → Save.**

Customers then see their bookings on the same phone or browser they booked with.

### 5. Create your staff login
The dashboard uses **email + password**:
1. **Authentication → Users → Add user → Create new user.**
2. Enter your email and a password, tick **Auto Confirm User**, and click **Create user**.
3. Make sure the same email is in the admins table (the last line of `schema.sql` adds it).
   To add more staff, create their user the same way, then run:
   ```sql
   insert into public.admins (email) values ('barber@yourbarbershop.ph');
   ```
4. Open the site at `#dashboard` and sign in.

### Later: turn on email codes for customers
1. Set up an email sender: **Authentication → Emails → SMTP Settings → Enable custom SMTP**.
   Gmail works without a domain: host `smtp.gmail.com`, port `465`, username = your Gmail,
   password = a Google **App Password** (needs 2-Step Verification on your Google account).
   With your own domain, Resend is a good choice (host `smtp.resend.com`, port `465`, username `resend`).
2. Templates can now be edited. In **Authentication → Emails → Templates**, put the code in
   both **Confirm signup** and **Magic Link**:
   ```html
   <h2>Your booking code</h2>
   <p>Enter this code to verify your email:</p>
   <p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
   ```
3. Add `VITE_EMAIL_CODES=on` to `.env` and restart `npm run dev`. Customers now verify their
   email with a code and can see their bookings from any device by signing in with it.

### 6. Put it online
```bash
npm run build
```
Upload the `dist/` folder to Netlify, Vercel or GitHub Pages. On Netlify/Vercel you can
instead connect your GitHub repo and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`
as environment variables in their settings.

Then in Supabase go to **Authentication → URL Configuration** and set **Site URL**
to your live address (e.g. `https://yourbarbershop.netlify.app`).

---

## Make it yours (no code needed)
Sign in at `#dashboard` with an admin email. The tabs there change everything customers see:

| Tab | What you can change |
|---|---|
| **Bookings** | Confirm, decline, check in by QR (camera or photo) or code; updates live |
| **Barbers** | Add, edit, hide, delete, reorder, upload a photo (saved in Supabase Storage) |
| **Services** | Add, edit, hide, delete, reorder; name, category, price, description |
| **Shop info** | Shop name, tagline, homepage text, address, phone, email, opening hours, closed days, policy |

Hiding a barber or service removes it from the website and booking form but keeps it on
old bookings, so prefer **Hide** over **Delete** for anything that has bookings.
`src/config.js` only holds sample content shown before Supabase is connected; the real
starting content is created by `schema.sql`.

## Pages
| Link | What it is |
|---|---|
| `#` | Home: hero, services, barbers, visit us |
| `#book` | Opens the booking popup (handy to share on Facebook) |
| `#my-booking` | Customer signs in with an email code to see, show or cancel bookings |
| `#dashboard` | Shop staff only: bookings, barbers, services, shop info |

## How the pieces fit

```
Customer (React)  ──insert booking──▶  Supabase: public.bookings  ◀──confirm / check in──  Dashboard (React, admins only)
       │                                         ▲
       └──── email code (Supabase Auth) ─────────┘   security rules in supabase/schema.sql
```

| File | What it does |
|---|---|
| `supabase/schema.sql` | Tables, double-booking guard, security rules, starting content, photo storage |
| `src/lib/supabase.js` | Connects to Supabase, friendly error messages |
| `src/lib/auth.js` | Send code, verify code, sign out, admin check |
| `src/lib/api.js` | Read/write bookings and shop content, photo upload, live updates |
| `src/lib/content.jsx` | Loads shop info, services and barbers for the whole site |
| `src/pages/admin/Manage.jsx` | Barbers, Services and Shop info editors |
| `src/components/Gates.jsx` | Email check while booking, customer sign-in, admin login |
| `src/components/EmailSignIn.jsx` | The email + code form |
| `src/components/BookingFlow.jsx` | The 4-step booking form |
| `src/pages/MyBooking.jsx`, `src/pages/Dashboard.jsx` | Customer and shop pages |

## Notes
- Free Supabase projects pause after a week with no activity; open the dashboard
  in Supabase to wake it, or upgrade to Pro for a live shop.
- Camera scanning needs HTTPS (Netlify and Vercel give you that). Uploading a photo
  of the QR works everywhere.
- Times and "today" use Philippine time (Asia/Manila).
- Already ran an older `schema.sql`? Just run the new one again: it adds the new tables and photo storage, removes the old branch column, and keeps your bookings.
