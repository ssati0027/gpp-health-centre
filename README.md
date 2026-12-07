# GPP Health Centre: clinic, pharmacy and scan centre system

Next.js + Supabase. Works on phone and PC. Free to host on Vercel and Supabase free tier.

## What it does

Each section enters one total per day (cash, UPI and card). No patient details are stored.
The doctor sees daily, monthly and yearly income, compares with last year, and exports to Excel.

| Login | Can do |
|---|---|
| Doctor (admin) | Everything: all sections' income, reports, settlements, share settings, users |
| Clinic staff | Enter and view clinic income |
| Pharmacy | Enter and view pharmacy income (today and up to 3 days back) |
| Scan centre | Enter and view scan centre income (today and up to 3 days back) |

Access is enforced in the database (Row Level Security), not just hidden in the screens.

Other things it does:
- **Incremental daily updates**: on Daily income, **+ Add to day** lets you enter each patient or batch (or tap quick-add chips like `+₹100`, `+₹200`, `+₹500`) and atomically adds it onto the day's running total, with an activity log and one-tap Undo. Switch to **Edit day totals** anytime to adjust the full day or mark it closed.
- **Day summary & WhatsApp share**: tap **Summary** on Daily income for a Cash/UPI/Card drawer breakdown with Copy and WhatsApp share, and **Share** on Settlements to send a partner's statement on WhatsApp.
- **Closed days**: on Daily income, "Closed today?" records a day with no income, so it stays marked closed on reports.
- **Reports**: month-by-month chart against last year, section filter (All / Clinic / Pharmacy / Scan), average income per weekday, how patients paid, print & Excel export, and a calendar for each month (darker days earned more). Export to Excel downloads a real Excel file (summary, day-by-day and all-entries sheets).
- **Scan types**: the scan centre enters the number of scans and amount for each scan type (X-Ray, Ultrasound,
  ECG, Echo to start), plus how it was paid. Each type can have its own clinic % (Share settings > Scan types);
  blank means the scan centre's default %. Reports and the Excel export show scans and income by type.
- **Passwords**: when the doctor creates a login or sets a new password, it is shown once with Copy and
  "Send on WhatsApp" buttons; it is never stored readable. Everyone can change their own password under
  My account (bottom-left menu, or the menu on phones).
- **Phone app**: in Chrome choose "Add to Home screen" (Safari: Share > Add to Home Screen) to get an app icon.

## Profit sharing

Set the clinic's % for the pharmacy and scan centre on the **Share settings** page. Each day's entry keeps the %
used that day, so changing it later doesn't alter past days (use "Apply to past days" if you do want that).
The pharmacy and scan centre collect from patients themselves; the doctor records each handover on
**Settlements** ("Record payment") and the app shows what each partner still owes.

## Setup

1. **Supabase**: create a free project at supabase.com.
   - SQL Editor: run `supabase/schema.sql`, then `supabase/005_daily_income.sql`, then `supabase/007_scan_types.sql`, then `supabase/008_incremental_updates.sql`.
   - Optional sample data: `supabase/demo_data.sql` adds 2 years of dummy entries; `supabase/demo_data_remove.sql`
     removes only those (real entries are kept).
   - Optional cleanup: `supabase/006_remove_patient_tables.sql` deletes the old patient, billing, scan report and
     prescription tables and their data. It cannot be undone.
   - Authentication > Providers > Email: turn **off** "Allow new users to sign up".
2. **First doctor login**:
   - Authentication > Users > Add user (email + password, tick Auto Confirm).
   - Copy the user's UID, then run in SQL Editor:
     `insert into profiles (id, full_name, email, role) values ('PASTE-UID', 'Dr Ravikeerti P Goudar', 'his@email.com', 'admin');`
3. **Keys**: Project Settings > API. Copy the Project URL, the anon (or publishable) key and the service_role key.
4. **Run locally**: copy `.env.example` to `.env.local`, fill the three values, then `npm install` and `npm run dev`.
5. **Deploy**: push to GitHub, import in Vercel, add the same three environment variables, deploy.
6. **In the app**: Share settings, set the clinic % for pharmacy and scan centre. Users page, create logins.

## Notes

- `SUPABASE_SERVICE_ROLE_KEY` must only be set on the server (Vercel env). Never put it in browser code.
- Free-tier limits: Supabase free projects pause after a week of no activity. Daily totals are tiny, so the
  500 MB database holds many years of data.

## Speed

- `vercel.json` runs the app in Mumbai (`bom1`). Keep your Supabase project in the same region
  (Supabase > Project Settings > General > Region). If Supabase is in Singapore, change it to `sin1`.
- Login checks happen locally (`getClaims`), so pages don't wait on Supabase Auth every time.

## Clinic details on the homepage

Edit `src/lib/clinic.ts` to add phone, address, timings and a Google Maps link. Empty fields are hidden.
