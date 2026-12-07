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
  redirect('/login');
}

// ---------- patients ----------
export async function createPatient(fd: FormData) {
  const { supabase } = await getSession();
  const name = str(fd, 'name');
  if (!name) redirect('/patients/new?error=Name is required');
  const { data, error } = await supabase
    .from('patients')
    .insert({
      name,
      phone: str(fd, 'phone') || null,
      age: num(fd, 'age'),
      gender: str(fd, 'gender') || null,
      address: str(fd, 'address') || null,
    })
    .select('id')
    .single();
  if (error) redirect('/patients/new?error=' + encodeURIComponent(error.message));
  const next = str(fd, 'next');
  redirect(next === 'bill' ? `/billing/new?patient=${data.id}` : `/patients/${data.id}`);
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
  if (error) redirect(`/patients/${patientId}?error=` + encodeURIComponent(error.message));
  revalidatePath(`/patients/${patientId}`);
  redirect(`/patients/${patientId}`);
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
  redirect(`/billing/${data}`);
}

export async function cancelInvoice(fd: FormData) {
  const { supabase } = await adminOnly();
  const id = str(fd, 'id');
  await supabase.from('invoices').update({ status: 'cancelled' }).eq('id', id);
  revalidatePath(`/billing/${id}`);
  redirect(`/billing/${id}`);
}

export async function markInvoicePaid(fd: FormData) {
  const { supabase } = await adminOnly();
  const id = str(fd, 'id');
  await supabase.from('invoices').update({ status: 'paid' }).eq('id', id).eq('status', 'pending');
  revalidatePath(`/billing/${id}`);
  redirect(`/billing/${id}`);
}

// ---------- services & shares (admin) ----------
export async function setDeptShare(fd: FormData) {
  const { supabase } = await adminOnly();
  const pct = Math.min(100, Math.max(0, num(fd, 'pct') ?? 0));
  await supabase.from('departments').update({ default_clinic_share_pct: pct }).eq('code', str(fd, 'code'));
  revalidatePath('/services');
  redirect('/services');
}

export async function createService(fd: FormData) {
  const { supabase } = await adminOnly();
  const name = str(fd, 'name');
  if (!name) redirect('/services');
  const pct = num(fd, 'pct');
  await supabase.from('services').insert({
    department: str(fd, 'department'),
    name,
    price: num(fd, 'price') ?? 0,
    clinic_share_pct: pct === null ? null : Math.min(100, Math.max(0, pct)),
  });
  revalidatePath('/services');
  redirect('/services');
}

export async function updateService(fd: FormData) {
  const { supabase } = await adminOnly();
  const pct = num(fd, 'pct');
  await supabase
    .from('services')
    .update({
      name: str(fd, 'name'),
      price: num(fd, 'price') ?? 0,
      clinic_share_pct: pct === null ? null : Math.min(100, Math.max(0, pct)),
      active: fd.get('active') === 'on',
    })
    .eq('id', str(fd, 'id'));
  revalidatePath('/services');
  redirect('/services');
}

// ---------- users (admin) ----------
export async function createUser(fd: FormData) {
  const { profile } = await adminOnly();
  const email = str(fd, 'email').toLowerCase();
  const password = str(fd, 'password');
  const full_name = str(fd, 'full_name');
  const role = str(fd, 'role');
  if (!email || !full_name || password.length < 8 || !['admin', 'staff', 'pharmacy', 'scan'].includes(role)) {
    redirect('/users?error=' + encodeURIComponent('Fill all fields. Password needs 8+ characters.'));
  }
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) redirect('/users?error=' + encodeURIComponent(error?.message ?? 'Could not create user'));
  const { error: pErr } = await admin
    .from('profiles')
    .insert({ id: data.user.id, full_name, email, role, active: true });
  if (pErr) {
    await admin.auth.admin.deleteUser(data.user.id);
    redirect('/users?error=' + encodeURIComponent(pErr.message));
  }
  void profile;
  revalidatePath('/users');
  redirect('/users?ok=' + encodeURIComponent(`Login created for ${full_name}`));
}

export async function toggleUser(fd: FormData) {
  const { profile } = await adminOnly();
  const id = str(fd, 'id');
  if (id === profile.id) redirect('/users?error=' + encodeURIComponent('You cannot deactivate yourself'));
  const admin = createAdminClient();
  await admin.from('profiles').update({ active: fd.get('active') === 'true' }).eq('id', id);
  revalidatePath('/users');
  redirect('/users');
}

export async function resetPassword(fd: FormData) {
  await adminOnly();
  const password = str(fd, 'password');
  if (password.length < 8) redirect('/users?error=' + encodeURIComponent('Password needs 8+ characters'));
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(str(fd, 'id'), { password });
  if (error) redirect('/users?error=' + encodeURIComponent(error.message));
  redirect('/users?ok=' + encodeURIComponent('Password updated'));
}
