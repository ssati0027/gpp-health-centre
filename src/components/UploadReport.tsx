'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

type P = { id: string; name: string; uhid: string; phone: string | null };

const MAX_MB = 20;

export default function UploadReport({ initialPatient }: { initialPatient?: P | null }) {
  const supabase = useMemo(() => createClient(), []);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<P[]>([]);
  const [patient, setPatient] = useState<P | null>(initialPatient ?? null);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [fileKey, setFileKey] = useState(0);

  useEffect(() => {
    const s = q.replace(/[%,()*\\]/g, ' ').trim();
    if (s.length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('patients')
        .select('id, name, uhid, phone')
        .or(`name.ilike.%${s}%,phone.ilike.%${s}%,uhid.ilike.%${s}%`)
        .limit(6);
      setResults((data as P[]) ?? []);
    }, 250);
    return () => clearTimeout(t);
  }, [q, supabase]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!patient) return setMsg({ ok: false, text: 'Select a patient first' });
    if (!files.length) return setMsg({ ok: false, text: 'Choose at least one file' });
    if (files.some((f) => f.size > MAX_MB * 1024 * 1024))
      return setMsg({ ok: false, text: `Each file must be under ${MAX_MB} MB` });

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
        title: files.length > 1 ? `${title || 'Scan'} (${f.name})` : title || f.name,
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
    setMsg({ ok: true, text: `${done} file(s) uploaded. The doctor can see them now.` });
    setTitle('');
    setNotes('');
    setFiles([]);
    setFileKey((k) => k + 1);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label">Patient</label>
        {patient ? (
          <div className="flex items-center justify-between rounded-lg border border-brand-100 bg-brand-50 px-3 py-2">
            <div>
              <div className="font-medium">{patient.name}</div>
              <div className="text-xs text-slate-500">
                {patient.uhid} {patient.phone ? `· ${patient.phone}` : ''}
              </div>
            </div>
            <button type="button" className="text-sm text-brand-700 underline" onClick={() => setPatient(null)}>
              Change
            </button>
          </div>
        ) : (
          <>
            <input
              className="input"
              placeholder="Search by name, phone or patient ID"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {results.length > 0 && (
              <ul className="mt-1 divide-y rounded-lg border bg-white">
                {results.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="w-full px-3 py-2 text-left hover:bg-slate-50"
                      onClick={() => {
                        setPatient(p);
                        setQ('');
                        setResults([]);
                      }}
                    >
                      <span className="font-medium">{p.name}</span>{' '}
                      <span className="text-xs text-slate-500">
                        {p.uhid} {p.phone ? `· ${p.phone}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="label">Scan / report title</label>
          <input
            className="input"
            placeholder="e.g. USG Abdomen"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>
        <div>
          <label className="label">Files (PDF or image, max {MAX_MB} MB each)</label>
          <input
            key={fileKey}
            type="file"
            multiple
            accept="application/pdf,image/*"
            className="input"
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          />
        </div>
      </div>

      <div>
        <label className="label">Notes for the doctor (optional)</label>
        <textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      {msg && (
        <p className={`rounded-lg p-2 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
          {msg.text}
        </p>
      )}
      <button className="btn-primary w-full md:w-auto" disabled={busy}>
        {busy ? 'Uploading…' : 'Upload report'}
      </button>
    </form>
  );
}
