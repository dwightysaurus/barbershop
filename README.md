# Barbershop booking website: React + Supabase

Same clean one-shop site as the demo version (booking popup, QR pass, shop
dashboard), but bookings are saved in a real **Supabase** database:

- Customers verify their email with a code sent by Supabase Auth.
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
1. In Supabase click **Connect** (or **Project Settings → API**) and copy the
   **Project URL** and the **anon / publishable key**.
2. In this folder, copy `.env.example` to a new file named `.env` and paste them in:
   ```
   VITE_SUPABASE_URL=https://abcdefgh.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
   Never put the **service_role** key in this file: it skips all security rules.
3. Run the site:
   ```bash
   npm install
   npm run dev
   ```

### 4. Make the email send a 6-digit code
1. Go to **Authentication → Emails (Email Templates)**.
2. Edit the **Magic Link** template and the **Confirm signup** template so they
   show the code, for example:
   ```html
   <h2>Your booking code</h2>
   <p>Enter this code to verify your email: <strong>{{ .Token }}</strong></p>
   ```
3. **Important:** Supabase's built-in email only sends to members of your Supabase
   team, and only about 2 emails per hour. That's fine for testing with your own
   email, but customers won't receive codes until you connect your own sender:
   **Authentication → Emails → SMTP Settings**. Resend, Brevo and AWS SES all work;
   Resend has a free plan and a step-by-step Supabase guide.

### 5. Add shop staff as admins
The email you put at the bottom of `schema.sql` is already an admin. To add more,
run this in the SQL Editor:
```sql
insert into public.admins (email) values ('barber@yourbarbershop.ph');
```
Then open the site at `#dashboard`, sign in with that email and the code you receive.

### 6. Put it online
```bash
npm run build
```
Upload the `dist/` folder to Netlify, Vercel or GitHub Pages. On Netlify/Vercel you can
instead connect your GitHub repo and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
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
