import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';

export type Role = 'admin' | 'staff' | 'pharmacy' | 'scan';
export type Dept = 'clinic' | 'pharmacy' | 'scan';
export type Profile = { id: string; full_name: string; email: string | null; role: Role; active: boolean };

export const DEPT_LABEL: Record<string, string> = {
  clinic: 'Clinic',
  pharmacy: 'Pharmacy',
  scan: 'Scan Centre',
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Doctor (Admin)',
  staff: 'Clinic staff',
  pharmacy: 'Pharmacy',
  scan: 'Scan Centre',
};

export function deptForRole(role: Role): Dept | null {
  return role === 'staff' ? 'clinic' : role === 'pharmacy' ? 'pharmacy' : role === 'scan' ? 'scan' : null;
}

// Runs once per request (React cache), shared by the layout and the page.
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/?login=1');
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, active')
    .eq('id', userId)
    .maybeSingle();
  if (!profile || !profile.active) redirect('/no-access');
  return { supabase, profile: profile as Profile };
});

export async function requireRole(allowed: Role[]) {
  const s = await getSession();
  if (!allowed.includes(s.profile.role)) redirect('/dashboard');
  return s;
}
