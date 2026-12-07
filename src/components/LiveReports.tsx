'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { fmtDateTime } from '@/lib/format';

type Row = {
  id: string;
  title: string;
  notes: string | null;
  file_path: string;
  file_name: string | null;
  created_at: string;
  reviewed: boolean;
  patients: { name: string; uhid: string } | null;
};

export default function LiveReports({ limit = 50, canReview = false }: { limit?: number; canReview?: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<Row[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('scan_reports')
      .select('id, title, notes, file_path, file_name, created_at, reviewed, patients(name, uhid)')
      .order('created_at', { ascending: false })
      .limit(limit);
    const list = ((data as any[]) ?? []) as Row[];
    setRows(list);
    if (list.length) {
      const { data: signed } = await supabase.storage
        .from('scan-reports')
        .createSignedUrls(
          list.map((r) => r.file_path),
          3600
        );
      const map: Record<string, string> = {};
      (signed ?? []).forEach((s: any) => {
        if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
      });
      setUrls(map);
    }
    setLoading(false);
  }, [supabase, limit]);

  useEffect(() => {
    load();
    const channel = supabase
      .channel('scan_reports_live_' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scan_reports' }, (payload: any) => {
        if (payload.eventType === 'INSERT' && payload.new?.id) {
          setFresh((s) => new Set(s).add(payload.new.id));
        }
        load();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, load]);

  async function markReviewed(r: Row) {
    if (!canReview || r.reviewed) return;
    await supabase.from('scan_reports').update({ reviewed: true, reviewed_at: new Date().toISOString() }).eq('id', r.id);
  }

  if (loading) return <p className="text-sm text-slate-500">Loading reports…</p>;
  if (!rows.length) return <p className="text-sm text-slate-500">No scan reports yet.</p>;

  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((r) => (
        <li key={r.id} className="flex items-start justify-between gap-3 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{r.title}</span>
              {fresh.has(r.id) && !r.reviewed && <span className="badge bg-amber-100 text-amber-800">New</span>}
              {canReview && !r.reviewed && !fresh.has(r.id) && (
                <span className="badge bg-amber-100 text-amber-800">Not reviewed</span>
              )}
              {r.reviewed && <span className="badge bg-emerald-100 text-emerald-700">Reviewed</span>}
            </div>
            <div className="text-sm text-slate-600">
              {r.patients?.name} <span className="text-slate-400">({r.patients?.uhid})</span>
            </div>
            <div className="text-xs text-slate-400">{fmtDateTime(r.created_at)}</div>
            {r.notes && <div className="mt-1 text-sm text-slate-600">{r.notes}</div>}
          </div>
          {urls[r.file_path] ? (
            <a
              href={urls[r.file_path]}
              target="_blank"
              rel="noreferrer"
              onClick={() => markReviewed(r)}
              className="btn-primary shrink-0 !px-3 !py-1.5"
            >
              View
            </a>
          ) : (
            <span className="text-xs text-slate-400">…</span>
          )}
        </li>
      ))}
    </ul>
  );
}
