'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileText, ImageIcon, ExternalLink, CheckCheck, ScanLine } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type Row = {
  id: string;
  title: string;
  notes: string | null;
  file_path: string;
  content_type: string | null;
  created_at: string;
  reviewed: boolean;
  patient_id: string;
  patients: { name: string; uhid: string } | null;
};

function ago(d: string) {
  const m = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  return new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' });
}

export default function LiveReports({
  limit = 50,
  canReview = false,
  compact = false,
  onlyNew = false,
}: {
  limit?: number;
  canReview?: boolean;
  compact?: boolean;
  onlyNew?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<Row[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    let q = supabase
      .from('scan_reports')
      .select('id, title, notes, file_path, content_type, created_at, reviewed, patient_id, patients(name, uhid)')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (onlyNew) q = q.eq('reviewed', false);
    const { data } = await q;
    const list = ((data as any[]) ?? []) as Row[];
    setRows(list);
    setLoading(false);
    if (list.length) {
      const { data: signed } = await supabase.storage.from('scan-reports').createSignedUrls(
        list.map((r) => r.file_path),
        3600
      );
      const map: Record<string, string> = {};
      (signed ?? []).forEach((s: any) => s.path && s.signedUrl && (map[s.path] = s.signedUrl));
      setUrls(map);
    }
  }, [supabase, limit, onlyNew]);

  useEffect(() => {
    load();
    const channel = supabase
      .channel('scan_reports_live_' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scan_reports' }, (payload: any) => {
        if (payload.eventType === 'INSERT' && payload.new?.id) setFresh((s) => new Set(s).add(payload.new.id));
        load();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, load]);

  async function markReviewed(r: Row) {
    if (!canReview || r.reviewed) return;
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, reviewed: true } : x)));
    await supabase.from('scan_reports').update({ reviewed: true, reviewed_at: new Date().toISOString() }).eq('id', r.id);
  }

  if (loading)
    return (
      <div className="space-y-3 p-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-12" />
        ))}
      </div>
    );

  if (!rows.length)
    return (
      <div className="flex flex-col items-center px-6 py-12 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-400">
          <ScanLine size={20} />
        </span>
        <div className="mt-3 text-sm font-semibold text-slate-900">{onlyNew ? 'All caught up' : 'No scan reports yet'}</div>
        <p className="mt-1 text-sm text-slate-500">{onlyNew ? 'Every report has been reviewed.' : 'Uploaded reports appear here instantly.'}</p>
      </div>
    );

  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((r) => {
        const isImg = r.content_type?.startsWith('image/');
        const Icon = isImg ? ImageIcon : FileText;
        const isNew = !r.reviewed;
        return (
          <li key={r.id} className={`flex items-center gap-3 px-4 py-3 md:px-5 ${fresh.has(r.id) ? 'bg-amber-50/60' : ''}`}>
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                isImg ? 'bg-violet-50 text-violet-600' : 'bg-red-50 text-red-600'
              }`}
            >
              <Icon size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-medium text-slate-900">{r.title}</span>
                {isNew && canReview && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-500" title="Not reviewed" />}
              </div>
              <div className="truncate text-xs text-slate-500">
                <Link href={`/patients/${r.patient_id}`} className="hover:text-slate-900 hover:underline">
                  {r.patients?.name}
                </Link>
                <span className="text-slate-300"> · </span>
                {r.patients?.uhid}
                <span className="text-slate-300"> · </span>
                {ago(r.created_at)}
              </div>
              {!compact && r.notes && <div className="mt-1 text-[13px] text-slate-600">{r.notes}</div>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {canReview && isNew && !compact && (
                <button onClick={() => markReviewed(r)} className="btn-subtle btn-sm max-sm:hidden" title="Mark as reviewed">
                  <CheckCheck size={15} /> Mark reviewed
                </button>
              )}
              {urls[r.file_path] ? (
                <a
                  href={urls[r.file_path]}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => markReviewed(r)}
                  className="btn-ghost btn-sm"
                >
                  Open <ExternalLink size={13} />
                </a>
              ) : (
                <span className="btn-ghost btn-sm pointer-events-none opacity-40">Open</span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
