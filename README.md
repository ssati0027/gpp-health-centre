# GPP Health Centre: clinic, pharmacy and scan centre system

Next.js + Supabase. Works on phone and PC. Free to host on Vercel and Supabase free tier.

## What each login can do

| Login | Sees |
|---|---|
| Doctor (admin) | Everything: patients, consultation notes, all bills, share breakdown, settlements, services and %, users, live scan reports |
| Clinic staff | Patients, clinic bills (consultation, dressing, injection, etc.) |
| Pharmacy | Patients (name and phone only), pharmacy bills only |
| Scan centre | Patients, scan bills, upload scan reports |

Access is enforced in the database (Row Level Security), not just hidden in the screens.

## Profit sharing

Set the **clinic share %** on the Services page: one default per department, and an optional override per service
(e.g. X-Ray 30%, Ultrasound 25%). Each bill stores the % used, so old bills never change when you edit prices later.
Discounts are spread across items before the share is calculated. The Settlements page shows, per date range, the
clinic share earned from each partner. The pharmacy and scan centre collect payment from patients
themselves; the doctor records each handover of the clinic share ("Record payment"), and the app shows
the outstanding balance each partner owes.

## Setup (about 20 minutes)

1. **Supabase**: create a free project at supabase.com.
   - SQL Editor: paste and run `supabase/schema.sql`.
   - SQL Editor: then run `supabase/002_dashboard.sql` (dashboard charts and speed indexes)
     and `supabase/003_partner_payments.sql` (track shares handed over by pharmacy and scan centre)
     and `supabase/004_prescriptions.sql` (prescription photo/PDF uploads, visible to the pharmacy).
   - Authentication > Providers > Email: turn **off** "Allow new users to sign up".
2. **First doctor login**:
   - Authentication > Users > Add user (email + password, tick Auto Confirm).
   - Copy the user's UID, then run in SQL Editor:
     `insert into profiles (id, full_name, email, role) values ('PASTE-UID', 'Dr Ravikeerti P Goudar', 'his@email.com', 'admin');`
3. **Keys**: Project Settings > API. Copy the Project URL, the anon (or publishable) key and the service_role key.
4. **Run locally**: copy `.env.example` to `.env.local`, fill the three values, then `npm install` and `npm run dev`.
5. **Deploy**: push this folder to GitHub, import it in Vercel, add the same three environment variables, deploy.
6. **In the app**: Services page, set prices and the clinic % for pharmacy and scan. Users page, create logins for
   pharmacy, scan centre and staff.

Partner percentages and all prices start at 0 on purpose. Nothing is assumed.

## Notes

- `SUPABASE_SERVICE_ROLE_KEY` must only be set on the server (Vercel env). Never put it in browser code.
- Scan files are in a private bucket; the doctor opens them through short-lived links. Max 20 MB, PDF or image.
- Live view: new scan uploads appear on the doctor's dashboard and Scan reports page without refreshing.
- Free-tier limits: Supabase free projects pause after a week of no activity, and have 500 MB database and 1 GB file
  storage. For real patient data, take regular backups and consider the paid tier. Indian health data is covered by
  the DPDP Act, so keep logins private and deactivate staff who leave.

## Speed

- `vercel.json` runs the app in Mumbai (`bom1`). Keep your Supabase project in the same region
  (Supabase > Project Settings > General > Region). If Supabase is in Singapore, change it to `sin1`.
- Login checks happen locally (`getClaims`), so pages don't wait on Supabase Auth every time.

## Clinic details on the homepage

Edit `src/lib/clinic.ts` to add phone, address, timings and a Google Maps link. Empty fields are hidden.
