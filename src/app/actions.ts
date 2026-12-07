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

async function adminOnly() {
  const s = await getSession();
  if (s.profile.role !== 'admin') throw new Error('Admin only');
  return s;
}

// ---------- auth ----------
export async function signIn(fd: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(fd, 'email'),
    password: str(fd, 'password'),
  });
  if (error) redirect('/login?error=' + encodeURIComponent('Wrong email or password'));
  redirect('/dashboard');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/');
}

// ---------- patients ----------
export async function createPatient(fd: FormData) {
  const { supabase } = await getSession();
  const name = str(fd, 'name');
  if (!name) fail('/patients/new', 'Name is required');
  const { data, error } = await supabase
    .from('patients')
    .insert({
      name,
      phone: str(fd, 'phone') || null,
      age: num(fd, 'age'),
      gender: str(fd, 'gender') || null,
      address: str(fd, 'address') || null,
    })
    .select('id, uhid')
    .single();
  if (error) fail('/patients/new', error.message);
  const next = str(fd, 'next');
  ok(next === 'bill' ? `/billing/new?patient=${data.id}` : `/patients/${data.id}`, `Patient registered · ${data.uhid}`);
}

export async function updatePatient(fd: FormData) {
  const { supabase } = await getSession();
  const id = str(fd, 'id');
  const name = str(fd, 'name');
  if (!name) fail(`/patients/${id}`, 'Name is required');
  const { error } = await supabase
    .from('patients')
    .update({
      name,
      phone: str(fd, 'phone') || null,
      age: num(fd, 'age'),
      gender: str(fd, 'gender') || null,
      address: str(fd, 'address') || null,
    })
    .eq('id', id);
  if (error) fail(`/patients/${id}`, error.message);
  revalidatePath(`/patients/${id}`);
  ok(`/patients/${id}`, 'Patient details updated');
}

export async function addVisit(fd: FormData) {
  const { supabase } = await adminOnly();
  const patientId = str(fd, 'patient_id');
  const { error } = await supabase.from('visits').insert({
    patient_id: patientId,
    complaint: str(fd, 'complaint') || null,
    vitals: str(fd, 'vitals') || null,
    diagnosis: str(fd, 'diagnosis') || null,
    prescription: str(fd, 'prescription') || null,
    advice: str(fd, 'advice') || null,
    follow_up_date: str(fd, 'follow_up_date') || null,
  });
  if (error) fail(`/patients/${patientId}?tab=consultations`, error.message);
  revalidatePath(`/patients/${patientId}`);
  ok(`/patients/${patientId}?tab=consultations`, 'Consultation saved');
}

// ---------- billing ----------
export async function createInvoiceAction(_prev: any, fd: FormData) {
  const supabase = await createClient();
  let items: any[] = [];
  try {
    items = JSON.parse(str(fd, 'items') || '[]');
  } catch {
    return { error: 'Invalid items' };
  }
  items = items
    .filter((i) => i.description && Number(i.qty) > 0)
    .map((i) => ({
      service_id: i.service_id || null,
      description: String(i.description),
      qty: Number(i.qty),
      unit_price: Number(i.unit_price) || 0,
    }));
  if (!items.length) return { error: 'Add at least one item' };

  const { data, error } = await supabase.rpc('create_invoice', {
    p_patient: str(fd, 'patient_id'),
    p_department: str(fd, 'department'),
    p_items: items,
    p_discount: num(fd, 'discount') ?? 0,
    p_payment_mode: str(fd, 'payment_mode'),
    p_notes: str(fd, 'notes'),
  });
  if (error) return { error: error.message };
  ok(`/billing/${data}`, 'Bill saved');
}

export async function cancelInvoice(fd: FormData) {
  const { supabase } = await adminOnly();
  const id = str(fd, 'id');
  await supabase.from('invoices').update({ status: 'cancelled' }).eq('id', id);
  revalidatePath(`/billing/${id}`);
  ok(`/billing/${id}`, 'Bill cancelled');
}

export async function markInvoicePaid(fd: FormData) {
  const { supabase } = await adminOnly();
  const id = str(fd, 'id');
  await supabase.from('invoices').update({ status: 'paid' }).eq('id', id).eq('status', 'pending');
  revalidatePath(`/billing/${id}`);
  ok(`/billing/${id}`, 'Marked as paid');
}

// ---------- services & shares (admin) ----------
export async function setDeptShare(fd: FormData) {
  const { supabase } = await adminOnly();
  const code = str(fd, 'code');
  await supabase.from('departments').update({ default_clinic_share_pct: pct(num(fd, 'pct')) ?? 0 }).eq('code', code);
  revalidatePath('/services');
  ok(`/services?dept=${code}`, 'Default share updated');
}

export async function createService(fd: FormData) {
  const { supabase } = await adminOnly();
  const name = str(fd, 'name');
  const department = str(fd, 'department');
  if (!name) fail(`/services?dept=${department}`, 'Service name is required');
  const { error } = await supabase.from('services').insert({
    department,
    name,
    price: num(fd, 'price') ?? 0,
    clinic_share_pct: pct(num(fd, 'pct')),
  });
  if (error) fail(`/services?dept=${department}`, error.message);
  revalidatePath('/services');
  ok(`/services?dept=${department}`, `${name} added`);
}

export async function updateService(fd: FormData) {
  const { supabase } = await adminOnly();
  const department = str(fd, 'department');
  const { error } = await supabase
    .from('services')
    .update({
      name: str(fd, 'name'),
      price: num(fd, 'price') ?? 0,
      clinic_share_pct: pct(num(fd, 'pct')),
      active: fd.get('active') === 'on',
    })
    .eq('id', str(fd, 'id'));
  if (error) fail(`/services?dept=${department}`, error.message);
  revalidatePath('/services');
  ok(`/services?dept=${department}`, 'Service updated');
}

// ---------- users (admin) ----------
export async function createUser(fd: FormData) {
  await adminOnly();
  const email = str(fd, 'email').toLowerCase();
  const password = str(fd, 'password');
  const full_name = str(fd, 'full_name');
  const role = str(fd, 'role');
  if (!email || !full_name || password.length < 8 || !['admin', 'staff', 'pharmacy', 'scan'].includes(role)) {
    fail('/users', 'Fill all fields. Password needs 8+ characters.');
  }
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) fail('/users', error?.message ?? 'Could not create user');
  const { error: pErr } = await admin.from('profiles').insert({ id: data.user!.id, full_name, email, role, active: true });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user!.id);
    fail('/users', pErr.message);
  }
  revalidatePath('/users');
  ok('/users', `Login created for ${full_name}`);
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

export async function resetPassword(fd: FormData) {
  await adminOnly();
  const password = str(fd, 'password');
  if (password.length < 8) fail('/users', 'Password needs 8+ characters');
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(str(fd, 'id'), { password });
  if (error) fail('/users', error.message);
  ok('/users', 'Password updated');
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
  ok(back, `Recorded ₹${amount!.toLocaleString('en-IN')} received from ${department === 'scan' ? 'Scan Centre' : 'Pharmacy'}`);
}

export async function deletePartnerPayment(fd: FormData) {
  const { supabase } = await adminOnly();
  const back = str(fd, 'back') || '/settlements';
  const { error } = await supabase.from('partner_payments').delete().eq('id', str(fd, 'id'));
  if (error) fail(back, error.message);
  revalidatePath('/settlements');
  ok(back, 'Payment entry removed');
}

/** Inline sign-in for the homepage: returns an error instead of redirecting to /login. */
export async function signInInline(_prev: { error?: string } | null, fd: FormData) {
  const email = str(fd, 'email');
  const password = str(fd, 'password');
  if (!email || !password) return { error: 'Enter your email and password' };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Wrong email or password' };
  redirect('/dashboard');
}
