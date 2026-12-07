'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  ImageIcon,
  ExternalLink,
  Trash2,
  UploadCloud,
  Camera,
  X,
  Loader2,
  AlertCircle,
  ClipboardList,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Modal } from './client-ui';

type Rx = {
  id: string;
  title: string;
  notes: string | null;
  file_path: string;
  content_type: string | null;
  created_at: string;
};

const MAX_MB = 20;
const OK = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

const when = (d: string) =>
  new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/* ---------- Upload dialog ---------- */
export function UploadPrescriptionButton({
  patientId,
  onDone,
  className = 'btn-primary btn-sm',
  label = 'Upload prescription',
}: {
  patientId: string;
  onDone?: () => void;
  className?: string;
  label?: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [files, setFiles] = useState<File[]>([]);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  function add(list: FileList | null) {
    if (!list) return;
    const arr = Array.from(list);
    const bad = arr.find((f) => !OK.includes(f.type) || f.size > MAX_MB * 1024 * 1024);
    setErr(bad ? `${bad.name}: only PDF or photos under ${MAX_MB} MB` : '');
    setFiles((c) => [...c, ...arr.filter((f) => OK.includes(f.type) && f.size <= MAX_MB * 1024 * 1024)]);
  }

  async function upload(close: () => void) {
    if (!files.length) return setErr('Add a photo or PDF of the prescription');
    setBusy(true);
    setErr('');
    for (const [i, f] of files.entries()) {
      const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${patientId}/${Date.now()}-${i}-${safe}`;
      const up = await supabase.storage.from('prescriptions').upload(path, f, { contentType: f.type });
      if (up.error) {
        setErr(`Upload failed: ${up.error.message}`);
        setBusy(false);
        return;
      }
      const base = title.trim() || 'Prescription';
      const ins = await supabase.from('prescriptions').insert({
        patient_id: patientId,
        title: files.length > 1 ? `${base} (page ${i + 1})` : base,
        notes: notes.trim() || null,
        file_path: path,
        file_name: f.name,
        content_type: f.type,
      });
      if (ins.error) {
        await supabase.storage.from('prescriptions').remove([path]);
        setErr(`Could not save: ${ins.error.message}`);
        setBusy(false);
        return;
      }
    }
    setBusy(false);
    setFiles([]);
    setTitle('');
    setNotes('');
    close();
    onDone?.();
  }

  return (
    <Modal
      title="Upload prescription"
      description="Attach a photo or PDF to this patient’s record. The pharmacy can see it straight away."
      trigger={(open) => (
        <button type="button" onClick={open} className={className}>
          <UploadCloud size={15} /> {label}
        </button>
      )}
    >
      {(close) => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:hidden">
            <button type="button" onClick={() => camera.current?.click()} className="btn-ghost h-12">
              <Camera size={18} /> Take photo
            </button>
            <button type="button" onClick={() => picker.current?.click()} className="btn-ghost h-12">
              <UploadCloud size={18} /> Choose file
            </button>
          </div>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              add(e.dataTransfer.files);
            }}
            onClick={() => picker.current?.click()}
            className={`hidden cursor-pointer flex-col items-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition sm:flex ${
              drag ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
            }`}
          >
            <UploadCloud size={22} className="text-brand-600" />
            <div className="mt-2 text-sm">
              <span className="font-semibold text-brand-700">Click to choose</span>
              <span className="text-slate-500"> or drag and drop</span>
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Photo or PDF · up to {MAX_MB} MB · several pages allowed</div>
          </div>
          <input ref={picker} type="file" multiple accept="application/pdf,image/*" className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { add(e.target.files); e.target.value = ''; }} />

          {files.length > 0 && (
            <ul className="space-y-1.5">
              {files.map((f, i) => {
                const Icon = f.type.startsWith('image/') ? ImageIcon : FileText;
                return (
                  <li key={i} className="flex items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2">
                    <Icon size={17} className="shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{f.name}</span>
                    <span className="text-xs tabular-nums text-slate-400">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                    <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="icon-btn h-7 w-7" aria-label="Remove">
                      <X size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          <div>
            <label className="label" htmlFor="rx-title">
              Title <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input id="rx-title" value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Prescription" />
          </div>
          <div>
            <label className="label" htmlFor="rx-notes">
              Note for the pharmacy <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input id="rx-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="input" placeholder="e.g. 30 days supply" />
          </div>

          {err && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle size={16} className="mt-px shrink-0" /> {err}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <button type="button" onClick={() => upload(close)} disabled={busy || !files.length} className="btn-primary">
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Uploading…
                </>
              ) : (
                <>
                  <UploadCloud size={16} /> Upload {files.length > 1 ? `${files.length} pages` : ''}
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/* ---------- List (live) ---------- */
export function PrescriptionList({ patientId, canUpload, canDelete }: { patientId: string; canUpload: boolean; canDelete: boolean }) {
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<Rx[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('prescriptions')
      .select('id, title, notes, file_path, content_type, created_at')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false });
    if (error) {
      setMissing(true);
      setRows([]);
      return;
    }
    const list = (data ?? []) as Rx[];
    setRows(list);
    if (list.length) {
      const { data: signed } = await supabase.storage.from('prescriptions').createSignedUrls(
        list.map((r) => r.file_path),
        3600
      );
      const m: Record<string, string> = {};
      (signed ?? []).forEach((s: any) => s.path && s.signedUrl && (m[s.path] = s.signedUrl));
      setUrls(m);
    }
  }, [supabase, patientId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel('rx_' + patientId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'prescriptions', filter: `patient_id=eq.${patientId}` }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [supabase, load, patientId]);

  async function remove(r: Rx) {
    if (!confirm(`Delete “${r.title}”? This cannot be undone.`)) return;
    await supabase.from('prescriptions').delete().eq('id', r.id);
    await supabase.storage.from('prescriptions').remove([r.file_path]);
    load();
  }

  if (rows === null)
    return (
      <div className="space-y-3 p-5">
        <div className="skeleton h-12" />
        <div className="skeleton h-12" />
      </div>
    );

  if (missing)
    return (
      <div className="flex items-start gap-2.5 p-5 text-sm text-amber-800">
        <AlertCircle size={17} className="mt-px shrink-0" />
        Prescription uploads need one database step: run supabase/004_prescriptions.sql in the Supabase SQL Editor.
      </div>
    );

  return (
    <>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 md:px-5">
        <span className="text-sm text-slate-500">
          {rows.length} prescription{rows.length === 1 ? '' : 's'}
        </span>
        {canUpload && <UploadPrescriptionButton patientId={patientId} onDone={load} />}
      </div>
      {!rows.length ? (
        <div className="flex flex-col items-center px-6 py-12 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-slate-400">
            <ClipboardList size={20} />
          </span>
          <div className="mt-3 text-sm font-semibold text-slate-900">No prescriptions uploaded</div>
          <p className="mt-1 text-sm text-slate-500">
            {canUpload ? 'Upload a photo or PDF of the prescription for the pharmacy.' : 'The clinic has not uploaded a prescription for this patient yet.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => {
            const img = r.content_type?.startsWith('image/');
            const Icon = img ? ImageIcon : FileText;
            const url = urls[r.file_path];
            return (
              <li key={r.id} className="flex items-center gap-3 px-4 py-3 md:px-5">
                {img && url ? (
                  <a href={url} target="_blank" rel="noreferrer" className="block h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  </a>
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                    <Icon size={20} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-slate-900">{r.title}</div>
                  <div className="truncate text-xs text-slate-500">
                    {when(r.created_at)}
                    {r.notes ? ` · ${r.notes}` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
                      Open <ExternalLink size={13} />
                    </a>
                  ) : (
                    <span className="btn-ghost btn-sm pointer-events-none opacity-40">Open</span>
                  )}
                  {canDelete && (
                    <button type="button" onClick={() => remove(r)} className="icon-btn h-8 w-8 hover:bg-red-50 hover:text-red-600" aria-label="Delete">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

/* ---------- Compact link for the pharmacy's new-bill screen ---------- */
export function LatestPrescriptionLink({ patientId }: { patientId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const [info, setInfo] = useState<{ url: string; count: number; when: string } | null>(null);
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('prescriptions')
        .select('file_path, created_at')
        .eq('patient_id', patientId)
        .order('created_at', { ascending: false })
        .limit(20);
      if (!data?.length) return;
      const { data: s } = await supabase.storage.from('prescriptions').createSignedUrl(data[0].file_path, 3600);
      if (s?.signedUrl) setInfo({ url: s.signedUrl, count: data.length, when: when(data[0].created_at) });
    })();
  }, [supabase, patientId]);
  if (!info) return null;
  return (
    <a
      href={info.url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-brand-800 ring-1 ring-inset ring-brand-200 hover:bg-brand-100"
      title={`Uploaded ${info.when}`}
    >
      <ClipboardList size={14} /> View prescription
      {info.count > 1 && <span className="text-brand-600">· latest of {info.count}</span>}
    </a>
  );
}
