import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  LIMITS,
  LiftTypeConfig,
  computeProjectProgress,
  createInitialStages,
  createPaymentMilestones,
  formatCapacityLabel,
  formatINR,
  isValidPhoneOptional,
} from '../types';

interface ProjectFormModalProps {
  open: boolean;
  onClose: () => void;
  liftTypes: LiftTypeConfig[];
  currentUser: { uid: string; name: string };
  canWrite: boolean;
  onCreated?: (projectId: string) => void;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  open,
  onClose,
  liftTypes,
  currentUser,
  canWrite,
  onCreated,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [liftType, setLiftType] = useState(liftTypes[0]?.name || 'Home lift (MRL gearless)');
  const [stops, setStops] = useState(4);
  const [capacity, setCapacity] = useState(liftTypes[0]?.capacities[0]?.label || '4p');
  const [orderValueRaw, setOrderValueRaw] = useState('');
  const [projectManager, setProjectManager] = useState('');
  const [leadTechnician, setLeadTechnician] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setCustomerName('');
    setPhone('');
    setSiteAddress('');
    setLiftType(liftTypes[0]?.name || 'Home lift (MRL gearless)');
    setStops(4);
    setCapacity(liftTypes[0]?.capacities[2]?.label || liftTypes[0]?.capacities[0]?.label || '4p');
    setOrderValueRaw('');
    setProjectManager('');
    setLeadTechnician('');
  }, [open, liftTypes]);

  if (!open) return null;

  const selectedLiftConfig = liftTypes.find((lt) => lt.name === liftType) || liftTypes[0];
  const parsedValue = Number(orderValueRaw.replace(/[^\d.]/g, '')) || 0;
  const previewMilestones = createPaymentMilestones(parsedValue);

  const handleLiftTypeChange = (nextName: string) => {
    setLiftType(nextName);
    const cfg = liftTypes.find((lt) => lt.name === nextName);
    if (cfg && cfg.capacities.length > 0) {
      setCapacity(cfg.capacities[0].label);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) {
      setError('You have view-only access. Ask an Owner/Admin to grant editing permissions.');
      return;
    }

    const name = customerName.trim();
    const phoneTrim = phone.trim();
    if (!name) {
      setError('Please enter the customer name.');
      return;
    }
    if (!isValidPhoneOptional(phoneTrim)) {
      setError('Phone number must contain at least 10 digits.');
      return;
    }
    const clampedStops = Math.max(2, Math.min(30, Math.round(stops)));
    if (!Number.isFinite(parsedValue) || parsedValue < 0) {
      setError('Please enter a valid order value.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const year = String(new Date().getFullYear());
      const counterRef = doc(db, 'counters', `project_${year}`);
      const nextCount = await runTransaction(db, async (tx) => {
        const snap = await tx.get(counterRef);
        const current = snap.exists() ? Number(snap.data().count || 0) : 0;
        const next = current + 1;
        tx.set(counterRef, { count: next, updatedAt: serverTimestamp() });
        return next;
      });

      const projectCode = `PE-${year}-${String(nextCount).padStart(4, '0')}`;
      const stages = createInitialStages();
      const payments = createPaymentMilestones(parsedValue);
      const { progressPercent, currentStageIndex } = computeProjectProgress(stages);

      const docRef = await addDoc(collection(db, 'projects'), {
        projectCode,
        customerName: name.slice(0, LIMITS.customerName),
        phone: phoneTrim.slice(0, LIMITS.phone),
        siteAddress: siteAddress.trim().slice(0, LIMITS.siteAddress),
        liftType: liftType.slice(0, 100),
        stops: clampedStops,
        capacity: capacity.slice(0, 40),
        orderValue: Math.round(parsedValue),
        projectManager: projectManager.trim().slice(0, 100),
        leadTechnician: leadTechnician.trim().slice(0, 100),
        stages,
        payments,
        currentStageIndex,
        progressPercent,
        createdAt: serverTimestamp(),
        createdByUid: currentUser.uid,
        createdByName: currentUser.name.slice(0, LIMITS.displayName),
        updatedAt: serverTimestamp(),
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });

      await addDoc(collection(db, 'projects', docRef.id, 'updates'), {
        text: `Project created (${projectCode}). Stage 1 "Enquiry received" marked complete.`,
        kind: 'stage',
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });

      onCreated?.(docRef.id);
      onClose();
    } catch (err) {
      setError("Couldn't create the project. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.CREATE, 'projects');
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#00051F]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-project-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.3)] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-[rgba(242,195,110,0.2)]">
          <div>
            <h2 id="new-project-title" className="font-display text-2xl sm:text-3xl font-bold text-[#F4EEDF]">
              New project
            </h2>
            <p className="text-xs text-[#B9C1DC]">
              Creates 12 installation stages (Stage 1 done) and 4 payment milestones automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new project modal"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[#B9C1DC] hover:text-[#F4EEDF] hover:bg-[#001A80] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {!canWrite && (
            <div className="p-3.5 rounded-[10px] bg-[#FFC266]/12 border border-[#FFC266]/35 text-[#FFC266] text-sm">
              You have view-only access. New projects cannot be saved.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-[10px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Customer name <span className="text-[#FF7A6B]">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.customerName}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer or residence name"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Phone number
              </label>
              <input
                type="tel"
                maxLength={LIMITS.phone}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98450 00000"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
              Site address
            </label>
            <input
              type="text"
              maxLength={LIMITS.siteAddress}
              value={siteAddress}
              onChange={(e) => setSiteAddress(e.target.value)}
              placeholder="Plot, layout, Bengaluru locality"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Lift type
              </label>
              <select
                value={liftType}
                onChange={(e) => handleLiftTypeChange(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
              >
                {liftTypes.map((lt) => (
                  <option key={lt.id} value={lt.name}>
                    {lt.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Stops (2–30)
              </label>
              <input
                type="number"
                min={2}
                max={30}
                value={stops}
                onChange={(e) => setStops(Number(e.target.value))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Capacity
              </label>
              <select
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
              >
                {(selectedLiftConfig?.capacities || []).map((c) => (
                  <option key={c.label} value={c.label}>
                    {formatCapacityLabel(c.label)} ({c.width} × {c.depth} mm)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Order value incl. GST (₹)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={orderValueRaw}
                onChange={(e) => setOrderValueRaw(e.target.value)}
                placeholder="e.g. 10,25,724"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm tabular-nums"
              />
            </div>
          </div>

          {parsedValue > 0 && (
            <div className="p-3.5 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.2)]">
              <div className="text-xs font-medium text-[#F2C36E] mb-2">
                Automatic payment schedule — {formatINR(parsedValue)}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {previewMilestones.map((m) => (
                  <div key={m.key}>
                    <div className="text-[#B9C1DC]">{m.percent}%</div>
                    <div className="text-[#F4EEDF] font-medium tabular-nums">
                      {formatINR(m.amount)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Project manager
              </label>
              <input
                type="text"
                maxLength={100}
                value={projectManager}
                onChange={(e) => setProjectManager(e.target.value)}
                placeholder="Name"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Lead technician
              </label>
              <input
                type="text"
                maxLength={100}
                value={leadTechnician}
                onChange={(e) => setLeadTechnician(e.target.value)}
                placeholder="Name"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[rgba(242,195,110,0.2)]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.25)] text-sm font-medium hover:border-[rgba(242,195,110,0.5)] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !canWrite}
              className="min-h-[44px] px-6 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? 'Creating project…' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
