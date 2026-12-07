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

export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, active')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile || !profile.active) redirect('/no-access');
  return { supabase, profile: profile as Profile };
});

export async function requireRole(allowed: Role[]) {
  const s = await getSession();
  if (!allowed.includes(s.profile.role)) redirect('/dashboard');
  return s;
}
