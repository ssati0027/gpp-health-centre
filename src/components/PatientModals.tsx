'use client';

import { Pencil, Plus, Save } from 'lucide-react';
import { Modal } from './client-ui';
import SubmitButton from './SubmitButton';
import PatientFields from './PatientFields';

export function EditPatientButton({ patient, action }: { patient: any; action: (fd: FormData) => void }) {
  return (
    <Modal
      title="Edit patient details"
      wide
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-ghost">
          <Pencil size={15} /> Edit
        </button>
      )}
    >
      {(close) => (
        <form action={action}>
          <input type="hidden" name="id" value={patient.id} />
          <PatientFields p={patient} />
          <div className="mt-6 flex justify-end gap-2">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">
              <Save size={16} /> Save changes
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}

const field = 'grid gap-1.5';
export function ConsultationButton({ patientId, action, label = 'Add consultation' }: { patientId: string; action: (fd: FormData) => void; label?: string }) {
  return (
    <Modal
      title="New consultation"
      description="Recorded under today’s date. Only the doctor can see consultation notes."
      wide
      trigger={(open) => (
        <button type="button" onClick={open} className="btn-primary">
          <Plus size={16} /> {label}
        </button>
      )}
    >
      {(close) => (
        <form action={action} className="space-y-4">
          <input type="hidden" name="patient_id" value={patientId} />
          <div className={field}>
            <label className="label !mb-0" htmlFor="complaint">
              Chief complaints
            </label>
            <textarea id="complaint" name="complaint" rows={2} className="input" placeholder="e.g. Increased thirst and fatigue for 2 weeks" />
          </div>
          <div className={field}>
            <label className="label !mb-0" htmlFor="vitals">
              Vitals and sugar
            </label>
            <input id="vitals" name="vitals" className="input" placeholder="BP 130/80, Pulse 78, FBS 120, PPBS 180, HbA1c 7.2, Wt 72 kg" />
            <span className="hint !mt-0">Separate readings with commas; each shows as its own chip.</span>
          </div>
          <div className={field}>
            <label className="label !mb-0" htmlFor="diagnosis">
              Diagnosis
            </label>
            <input id="diagnosis" name="diagnosis" className="input" />
          </div>
          <div className={field}>
            <label className="label !mb-0" htmlFor="prescription">
              Prescription (Rx)
            </label>
            <textarea
              id="prescription"
              name="prescription"
              rows={5}
              className="input font-mono text-[13px] leading-relaxed"
              placeholder={'One medicine per line\nTab Metformin 500mg  1-0-1  after food  × 30 days'}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className={`${field} sm:col-span-2`}>
              <label className="label !mb-0" htmlFor="advice">
                Advice
              </label>
              <input id="advice" name="advice" className="input" placeholder="Diet, exercise, tests" />
            </div>
            <div className={field}>
              <label className="label !mb-0" htmlFor="follow_up_date">
                Follow-up date
              </label>
              <input id="follow_up_date" type="date" name="follow_up_date" className="input" />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={close} className="btn-ghost">
              Cancel
            </button>
            <SubmitButton pendingText="Saving…">
              <Save size={16} /> Save consultation
            </SubmitButton>
          </div>
        </form>
      )}
    </Modal>
  );
}
