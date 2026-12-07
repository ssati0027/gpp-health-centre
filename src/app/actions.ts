'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getSession } from '@/lib/auth';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const num = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v === '' ? null : Number(v);
};
const ok = (path: string, msg: string) => redirect(`${path}${path.includes('?') ? '&' : '?'}ok=${encodeURIComponent(msg)}`);
const fail = (path: string, msg: string) =>
  redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(msg)}`);
const pct = (v: number | null) => (v === null ? null : Math.min(100, Math.max(0, v)));
const DEPT: Record<string, string> = { clinic: 'Clinic', pharmacy: 'Pharmacy', scan: 'Scan Centre' };

async function adminOnly() {
  const s = await getSession();
  if (s.profile.role !== 'admin') throw new Error('Admin only');
  return s;
}

// ---------- auth ----------
export async function signIn(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: str(fd, 'email'), password: str(fd, 'password') });
  if (error) redirect('/login?error=' + encodeURIComponent('Wrong email or password'));
  redirect('/dashboard');
}

/** Homepage sign-in: returns an error instead of redirecting to /login. */
export async function signInInline(_prev: { error?: string } | null, fd: FormData) {
  const email = str(fd, 'email');
  const password = str(fd, 'password');
  if (!email || !password) return { error: 'Enter your email and password' };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Wrong email or password' };
  redirect('/dashboard');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}

// ---------- daily income ----------
export async function saveDailyEntries(_prev: { error?: string } | null, fd: FormData) {
  const { supabase } = await getSession();
  const date = str(fd, 'date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Choose a valid date' };
  const depts = fd.getAll('dept').map(String).filter((d) => DEPT[d]);
  if (!depts.length) return { error: 'Nothing to save' };

  const saved: string[] = [];
  for (const d of depts) {
    const cash = num(fd, `${d}_cash`) ?? 0;
    const upi = num(fd, `${d}_upi`) ?? 0;
    const card = num(fd, `${d}_card`) ?? 0;
    const touched = str(fd, `${d}_touched`) === '1';
    if (!touched) continue; // leave untouched sections as they are
    if ([cash, upi, card].some((v) => !Number.isFinite(v) || v < 0)) return { error: `${DEPT[d]}: amounts must be 0 or more` };
    // scan centre with scan types: save the per-type counts and amounts with the day
    const typeIds = d === 'scan' ? fd.getAll('scan_type_id').map(String) : [];
    const items = typeIds
      .map((id) => ({ type_id: id, scans: Math.round(num(fd, `scan_t_${id}_n`) ?? 0), amount: num(fd, `scan_t_${id}_amt`) ?? 0 }))
      .filter((x) => x.scans > 0 || x.amount > 0);
    if (items.some((x) => !Number.isFinite(x.scans) || !Number.isFinite(x.amount) || x.scans < 0 || x.amount < 0)) {
      return { error: 'Scan Centre: scan counts and amounts must be 0 or more' };
    }
    const itemsTotal = items.reduce((s, x) => s + x.amount, 0);
    if (items.length && Math.abs(itemsTotal - (cash + upi + card)) > 0.004) {
      return { error: `Scan Centre: scan amounts add up to ₹${itemsTotal} but cash + UPI + card is ₹${cash + upi + card}. Make them match.` };
    }
    const { error } = typeIds.length
      ? await supabase.rpc('save_scan_day', { p_date: date, p_cash: cash, p_upi: upi, p_card: card, p_notes: str(fd, `${d}_notes`), p_items: items })
      : await supabase.rpc('save_daily_entry', {
          p_date: date,
          p_department: d,
          p_cash: cash,
          p_upi: upi,
          p_card: card,
          p_notes: str(fd, `${d}_notes`),
        });
    if (error) return { error: `${DEPT[d]}: ${error.message}` };
    saved.push(DEPT[d]);
  }
  if (!saved.length) return { error: 'Enter at least one amount' };
  revalidatePath('/dashboard');
  revalidatePath('/entry');
  revalidatePath('/reports');
  revalidatePath('/settlements');
  const mode = str(fd, 'mode') === 'edit' ? '&mode=edit' : '';
  ok(`/entry?date=${date}${mode}`, `Saved ${saved.join(', ')} for ${new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`);
}

export async function addDailyEntries(_prev: { error?: string } | null, fd: FormData) {
  const { supabase } = await getSession();
  const date = str(fd, 'date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: 'Choose a valid date' };
  const depts = fd.getAll('dept').map(String).filter((d) => DEPT[d]);
  if (!depts.length) return { error: 'Nothing to add' };

  const added: string[] = [];
  for (const d of depts) {
    const cash = num(fd, `${d}_cash`) ?? 0;
    const upi = num(fd, `${d}_upi`) ?? 0;
    const card = num(fd, `${d}_card`) ?? 0;
    if ([cash, upi, card].some((v) => !Number.isFinite(v) || v < 0)) return { error: `${DEPT[d]}: amounts must be 0 or more` };

    const typeIds = d === 'scan' ? fd.getAll('scan_type_id').map(String) : [];
    const items = typeIds
      .map((id) => ({ type_id: id, scans: Math.round(num(fd, `scan_t_${id}_n`) ?? 0), amount: num(fd, `scan_t_${id}_amt`) ?? 0 }))
      .filter((x) => x.scans > 0 || x.amount > 0);
    if (items.some((x) => !Number.isFinite(x.scans) || !Number.isFinite(x.amount) || x.scans < 0 || x.amount < 0)) {
      return { error: 'Scan Centre: scan counts and amounts must be 0 or more' };
    }

    const rowTotal = cash + upi + card;
    if (rowTotal === 0 && items.length === 0) continue;

    const itemsTotal = items.reduce((s, x) => s + x.amount, 0);
    if (items.length && Math.abs(itemsTotal - rowTotal) > 0.004) {
      return { error: `Scan Centre: scan amounts add up to ₹${itemsTotal} but cash + UPI + card is ₹${rowTotal}. Make them match.` };
    }
    if (rowTotal <= 0) return { error: `${DEPT[d]}: enter an amount greater than 0` };

    const { error } = typeIds.length
      ? await supabase.rpc('add_scan_day', { p_date: date, p_cash: cash, p_upi: upi, p_card: card, p_notes: str(fd, `${d}_notes`), p_items: items })
      : await supabase.rpc('add_daily_entry', {
          p_date: date,
          p_department: d,
          p_cash: cash,
          p_upi: upi,
          p_card: card,
          p_notes: str(fd, `${d}_notes`),
        });
    if (error) {
      if (error.message.includes('add_daily_entry') || error.message.includes('add_scan_day')) {
        return { error: 'Run supabase/008_incremental_updates.sql in the Supabase SQL Editor first.' };
      }
      return { error: `${DEPT[d]}: ${error.message}` };
    }
    added.push(`₹${rowTotal.toLocaleString('en-IN')} to ${DEPT[d]}`);
  }
  if (!added.length) return { error: 'Enter at least one amount to add' };
  revalidatePath('/dashboard');
  revalidatePath('/entry');
  revalidatePath('/reports');
  revalidatePath('/settlements');
  const deptFilter = str(fd, 'dept_filter');
  const q = deptFilter && DEPT[deptFilter] ? `&dept=${deptFilter}` : '';
  ok(`/entry?date=${date}${q}`, `Added ${added.join(', ')}`);
}

export async function undoDailyEntryLog(fd: FormData) {
  const { supabase } = await getSession();
  const date = str(fd, 'date');
  const id = str(fd, 'id');
  const { error } = await supabase.rpc('undo_daily_entry_log', { p_log_id: id });
  if (error) fail(`/entry?date=${date}`, error.message);
  revalidatePath('/dashboard');
  revalidatePath('/entry');
  revalidatePath('/reports');
  revalidatePath('/settlements');
  ok(`/entry?date=${date}`, 'Update removed from today’s total');
}

export async function deleteDailyEntry(fd: FormData) {
  const { supabase } = await adminOnly();
  const date = str(fd, 'date');
  const { error } = await supabase.from('daily_entries').delete().eq('id', str(fd, 'id'));
  if (error) fail(`/entry?date=${date}`, error.message);
  revalidatePath('/dashboard');
  revalidatePath('/entry');
  revalidatePath('/reports');
  revalidatePath('/settlements');
  ok(`/entry?date=${date}&mode=edit`, 'Entry deleted');
}

// ---------- scan types (admin) ----------
export async function saveScanType(fd: FormData) {
  const { supabase } = await adminOnly();
  const id = str(fd, 'id');
  const name = str(fd, 'name');
  const p = num(fd, 'pct');
  if (!name) fail('/services', 'Enter a name for the scan type');
  if (p !== null && (!Number.isFinite(p) || p < 0 || p > 100)) fail('/services', 'Clinic % must be between 0 and 100');
  const row = { name, clinic_share_pct: p === null ? null : pct(p) };
  if (id) {
    const { error } = await supabase.from('scan_types').update(row).eq('id', id);
    if (error) fail('/services', error.code === '23505' ? 'A scan type with that name already exists' : error.message);
  } else {
    const { data: last } = await supabase.from('scan_types').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();
    const { error } = await supabase.from('scan_types').insert({ ...row, sort_order: (last?.sort_order ?? 0) + 1 });
    if (error) fail('/services', error.code === '23505' ? 'A scan type with that name already exists' : error.message);
  }
  revalidatePath('/services');
  revalidatePath('/entry');
  ok('/services', id ? `${name} updated` : `${name} added`);
}

export async function toggleScanType(fd: FormData) {
  const { supabase } = await adminOnly();
  const active = str(fd, 'active') === 'true';
  const { error } = await supabase.from('scan_types').update({ active }).eq('id', str(fd, 'id'));
  if (error) fail('/services', error.message);
  revalidatePath('/services');
  revalidatePath('/entry');
  ok('/services', active ? 'Scan type shown again' : 'Scan type hidden. Past figures are kept.');
}

// ---------- share settings (admin) ----------
export async function setDeptShare(fd: FormData) {
  const { supabase } = await adminOnly();
  const code = str(fd, 'code');
  if (!['pharmacy', 'scan'].includes(code)) fail('/services', 'Unknown section');
  const { error } = await supabase.from('departments').update({ default_clinic_share_pct: pct(num(fd, 'pct')) ?? 0 }).eq('code', code);
  if (error) fail('/services', error.message);
  revalidatePath('/services');
  ok('/services', `${DEPT[code]} share updated. New entries will use it.`);
}

export async function reapplyShare(fd: FormData) {
  const { supabase } = await adminOnly();
  const code = str(fd, 'code');
  const from = str(fd, 'from');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) fail('/services', 'Choose a start date');
  const { data, error } = await supabase.rpc('reapply_share', { p_department: code, p_from: from });
  if (error) fail('/services', error.message);
  revalidatePath('/dashboard');
  ok('/services', `Updated ${data ?? 0} ${DEPT[code]} day${data === 1 ? '' : 's'} to the current %`);
}

// ---------- users (admin) ----------
export type CredState = { error?: string; done?: { name: string; email: string; password: string; isNew: boolean } } | null;

export async function createUser(_prev: CredState, fd: FormData): Promise<CredState> {
  await adminOnly();
  const email = str(fd, 'email').toLowerCase();
  const password = str(fd, 'password');
  const full_name = str(fd, 'full_name');
  const role = str(fd, 'role');
  if (!email || !full_name || !['admin', 'staff', 'pharmacy', 'scan'].includes(role)) return { error: 'Fill in every field.' };
  if (password.length < 8) return { error: 'Password needs at least 8 characters.' };
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) return { error: error?.message ?? 'Could not create the login.' };
  const { error: pErr } = await admin.from('profiles').insert({ id: data.user.id, full_name, email, role, active: true });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id);
    return { error: pErr.message };
  }
  revalidatePath('/users');
  // returned once to the doctor's screen so it can be shared; never stored anywhere readable
  return { done: { name: full_name, email, password, isNew: true } };
}

export async function toggleUser(fd: FormData) {
  const { profile } = await adminOnly();
  const id = str(fd, 'id');
  if (id === profile.id) fail('/users', 'You cannot deactivate yourself');
  const active = fd.get('active') === 'true';
  const admin = createAdminClient();
  await admin.from('profiles').update({ active }).eq('id', id);
  revalidatePath('/users');
  ok('/users', active ? 'Login reactivated' : 'Login deactivated');
}

export async function resetPassword(_prev: CredState, fd: FormData): Promise<CredState> {
  await adminOnly();
  const password = str(fd, 'password');
  if (password.length < 8) return { error: 'Password needs at least 8 characters.' };
  const admin = createAdminClient();
  const id = str(fd, 'id');
  const { error } = await admin.auth.admin.updateUserById(id, { password });
  if (error) return { error: error.message };
  return { done: { name: str(fd, 'name'), email: str(fd, 'email'), password, isNew: false } };
}

/** Any signed-in user: change their own password after confirming the current one. */
export async function changeOwnPassword(_prev: { error?: string; ok?: boolean } | null, fd: FormData) {
  const { supabase, profile } = await getSession();
  const current = str(fd, 'current');
  const next = str(fd, 'password');
  if (next.length < 8) return { error: 'New password needs at least 8 characters.' };
  if (next !== str(fd, 'confirm')) return { error: 'The two new passwords do not match.' };
  if (next === current) return { error: 'Choose a password different from the current one.' };
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: profile.email ?? '', password: current });
  if (wrong) return { error: 'Current password is wrong.' };
  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { error: error.message };
  return { ok: true };
}

// ---------- partner share collection (admin) ----------
export async function recordPartnerPayment(fd: FormData) {
  const { supabase } = await adminOnly();
  const back = str(fd, 'back') || '/settlements';
  const department = str(fd, 'department');
  const amount = num(fd, 'amount');
  if (!['pharmacy', 'scan'].includes(department) || !amount || amount <= 0) fail(back, 'Enter a valid amount');
  const { error } = await supabase.from('partner_payments').insert({
    department,
    amount,
    paid_on: str(fd, 'paid_on') || undefined,
    mode: str(fd, 'mode') || 'cash',
    reference: str(fd, 'reference') || null,
    notes: str(fd, 'notes') || null,
  });
  if (error) fail(back, error.message);
  revalidatePath('/settlements');
  revalidatePath('/dashboard');
  ok(back, `Recorded ₹${amount!.toLocaleString('en-IN')} received from ${DEPT[department]}`);
}

export async function deletePartnerPayment(fd: FormData) {
  const { supabase } = await adminOnly();
  const back = str(fd, 'back') || '/settlements';
  const { error } = await supabase.from('partner_payments').delete().eq('id', str(fd, 'id'));
  if (error) fail(back, error.message);
  revalidatePath('/settlements');
  ok(back, 'Payment entry removed');
}
