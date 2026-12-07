'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { UploadCloud, FileText, ImageIcon, X, Search, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type P = { id: string; name: string; uhid: string; phone: string | null };
const MAX_MB = 20;
const OK_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export default function UploadReport({ initialPatient }: { initialPatient?: P | null }) {
  const supabase = useMemo(() => createClient(), []);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<P[]>([]);
  const [patient, setPatient] = useState<P | null>(initialPatient ?? null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const s = q.replace(/[%,()*\\]/g, ' ').trim();
    if (s.length < 2) return setResults([]);
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('patients')
        .select('id, name, uhid, phone')
        .or(`name.ilike.%${s}%,phone.ilike.%${s}%,uhid.ilike.%${s}%`)
        .limit(6);
      setResults((data as P[]) ?? []);
    }, 200);
    return () => clearTimeout(t);
  }, [q, supabase]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const arr = Array.from(list);
    const bad = arr.find((f) => !OK_TYPES.includes(f.type) || f.size > MAX_MB * 1024 * 1024);
    if (bad) setMsg({ ok: false, text: `${bad.name}: only PDF or images under ${MAX_MB} MB` });
    setFiles((cur) => [...cur, ...arr.filter((f) => OK_TYPES.includes(f.type) && f.size <= MAX_MB * 1024 * 1024)]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!patient) return setMsg({ ok: false, text: 'Select a patient first' });
    if (!files.length) return setMsg({ ok: false, text: 'Add at least one file' });
    setBusy(true);
    let done = 0;
    for (const f of files) {
      const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${patient.id}/${Date.now()}-${safe}`;
      const up = await supabase.storage.from('scan-reports').upload(path, f, { contentType: f.type });
      if (up.error) {
        setMsg({ ok: false, text: `Upload failed: ${up.error.message}` });
        setBusy(false);
        return;
      }
      const ins = await supabase.from('scan_reports').insert({
        patient_id: patient.id,
        title: files.length > 1 ? `${title || 'Scan'} (${f.name})` : title || f.name.replace(/\.[^.]+$/, ''),
        notes: notes || null,
        file_path: path,
        file_name: f.name,
        content_type: f.type,
      });
      if (ins.error) {
        await supabase.storage.from('scan-reports').remove([path]);
        setMsg({ ok: false, text: `Could not save report: ${ins.error.message}` });
        setBusy(false);
        return;
      }
      done++;
    }
    setBusy(false);
    setMsg({ ok: true, text: `${done} file${done > 1 ? 's' : ''} uploaded. The doctor can see ${done > 1 ? 'them' : 'it'} now.` });
    setTitle('');
    setNotes('');
    setFiles([]);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label">Patient</label>
        {patient ? (
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-slate-900">{patient.name}</div>
              <div className="text-xs text-slate-500">
                {patient.uhid}
                {patient.phone ? ` · ${patient.phone}` : ''}
              </div>
            </div>
            <button type="button" className="btn-subtle btn-sm" onClick={() => setPatient(null)}>
              Change
            </button>
          </div>
        ) : (
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder="Search name, phone or patient ID" value={q} onChange={(e) => setQ(e.target.value)} />
            {results.length > 0 && (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg animate-in">
                {results.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-slate-50"
                      onClick={() => {
                        setPatient(p);
                        setQ('');
                        setResults([]);
                      }}
                    >
                      <span className="font-medium text-slate-900">{p.name}</span>
                      <span className="text-xs text-slate-500">
                        {p.uhid}
                        {p.phone ? ` · ${p.phone}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div>
        <label className="label">Report title</label>
        <input className="input" placeholder="e.g. USG Abdomen" value={title} onChange={(e) => setTitle(e.target.value)} />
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
          addFiles(e.dataTransfer.files);
        }}
        onClick={() => picker.current?.click()}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${
          drag ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
        }`}
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <UploadCloud size={20} />
        </span>
        <div className="mt-3 text-sm">
          <span className="font-semibold text-brand-700">Click to upload</span>
          <span className="text-slate-500"> or drag and drop</span>
        </div>
        <div className="mt-0.5 text-xs text-slate-500">PDF, JPG or PNG · up to {MAX_MB} MB each</div>
        <input
          ref={picker}
          type="file"
          multiple
          accept="application/pdf,image/*"
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((f, i) => {
            const Icon = f.type.startsWith('image/') ? ImageIcon : FileText;
            return (
              <li key={i} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2">
                <Icon size={18} className="shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{f.name}</span>
                <span className="text-xs tabular-nums text-slate-400">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} className="icon-btn h-7 w-7">
                  <X size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div>
        <label className="label">
          Notes for the doctor <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Findings, impression…" />
      </div>

      {msg && (
        <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
          {msg.ok ? <CheckCircle2 size={17} className="mt-px shrink-0" /> : <AlertCircle size={17} className="mt-px shrink-0" />}
          {msg.text}
        </div>
      )}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? (
          <>
            <Loader2 size={16} className="animate-spin" /> Uploading…
          </>
        ) : (
          <>
            <UploadCloud size={16} /> Upload {files.length > 1 ? `${files.length} files` : 'report'}
          </>
        )}
      </button>
    </form>
  );
}
