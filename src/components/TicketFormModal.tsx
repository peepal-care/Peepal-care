import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { AlertTriangle, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  FLOOR_LEVEL_OPTIONS,
  ISSUE_GUIDES,
  LIFT_USABILITY_OPTIONS,
  LIMITS,
  LiftUsability,
  PRIORITY_SLA_HOURS,
  Project,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TIME_SLOTS,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  TimeSlot,
  getTicketNoPrefix,
  isValidPhoneOptional,
  todayISODate,
} from '../types';

export interface TicketPrefill {
  projectId?: string;
  category?: TicketCategory;
  description?: string;
}

interface TicketFormModalProps {
  open: boolean;
  onClose: () => void;
  projects: Project[];
  prefill?: TicketPrefill | null;
  currentUser: { uid: string; name: string };
  canWrite: boolean;
  onCreated?: (ticketId: string) => void;
}

export const TicketFormModal: React.FC<TicketFormModalProps> = ({
  open,
  onClose,
  projects,
  prefill,
  currentUser,
  canWrite,
  onCreated,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [projectId, setProjectId] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Service request');
  const [priority, setPriority] = useState<TicketPriority>('Normal');
  const [description, setDescription] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<TimeSlot>('Any time');
  const [technician, setTechnician] = useState('');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [floorLevel, setFloorLevel] = useState('');
  const [liftUsable, setLiftUsable] = useState<LiftUsability | ''>('');
  const [errorCode, setErrorCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const minDate = todayISODate();

  useEffect(() => {
    if (!open) return;
    setError('');
    setCustomerName('');
    setPhone('');
    setSiteAddress('');
    setCategory(prefill?.category || 'Service request');
    setPriority('Normal');
    setDescription(prefill?.description || '');
    setPreferredDate('');
    setPreferredTimeSlot('Any time');
    setTechnician('');
    setSymptoms([]);
    setFloorLevel('');
    setLiftUsable('');
    setErrorCode('');

    if (prefill?.projectId) {
      const matched = projects.find((p) => p.id === prefill.projectId);
      if (matched) {
        setProjectId(matched.id);
        setCustomerName(matched.customerName);
        setPhone(matched.phone);
        setSiteAddress(matched.siteAddress);
        return;
      }
    }
    setProjectId('');
  }, [open, prefill, projects]);

  if (!open) return null;

  const handleProjectChange = (nextProjectId: string) => {
    setProjectId(nextProjectId);
    if (!nextProjectId) return;
    const matched = projects.find((p) => p.id === nextProjectId);
    if (matched) {
      setCustomerName(matched.customerName);
      setPhone(matched.phone);
      setSiteAddress(matched.siteAddress);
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
    const siteTrim = siteAddress.trim();
    const descTrim = description.trim();
    const techTrim = technician.trim();

    if (!name) {
      setError('Please enter the customer name.');
      return;
    }
    if (!isValidPhoneOptional(phoneTrim)) {
      setError('Phone number must contain at least 10 digits.');
      return;
    }
    if (preferredDate && preferredDate < minDate) {
      setError('Preferred visit date cannot be in the past.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const prefix = getTicketNoPrefix();
      const counterRef = doc(db, 'counters', `ticket_${prefix}`);
      const nextCount = await runTransaction(db, async (tx) => {
        const snap = await tx.get(counterRef);
        const current = snap.exists() ? Number(snap.data().count || 0) : 0;
        const next = current + 1;
        tx.set(counterRef, { count: next, updatedAt: serverTimestamp() });
        return next;
      });

      const ticketNo = `TKT-${prefix}-${String(nextCount).padStart(3, '0')}`;
      const linkedProject = projects.find((p) => p.id === projectId);
      const initialStatus: TicketStatus = techTrim ? 'Assigned' : 'Open';
      const slaHours = PRIORITY_SLA_HOURS[priority];

      const docRef = await addDoc(collection(db, 'tickets'), {
        ticketNo,
        customerName: name.slice(0, LIMITS.customerName),
        phone: phoneTrim.slice(0, LIMITS.phone),
        projectId: linkedProject ? linkedProject.id : '',
        projectCode: linkedProject ? linkedProject.projectCode : '',
        siteAddress: siteTrim.slice(0, LIMITS.siteAddress),
        category,
        priority,
        description: descTrim.slice(0, LIMITS.description),
        preferredDate,
        preferredTimeSlot,
        technician: techTrim.slice(0, LIMITS.technician),
        status: initialStatus,
        rating: 0,
        slaHours,
        symptoms: symptoms.map((s) => s.slice(0, 60)).slice(0, 10),
        floorLevel: floorLevel.slice(0, LIMITS.floorLevel),
        liftUsable,
        personStuck: symptoms.includes('Person inside lift'),
        errorCode: errorCode.trim().slice(0, LIMITS.errorCode),
        source: 'Staff desk',
        createdAt: serverTimestamp(),
        createdByUid: currentUser.uid,
        createdByName: currentUser.name.slice(0, LIMITS.displayName),
        updatedAt: serverTimestamp(),
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });

      await addDoc(collection(db, 'tickets', docRef.id, 'history'), {
        action: 'Ticket created',
        detail: techTrim
          ? `Status set to Assigned (${techTrim}) · ${priority} priority`
          : `Status set to Open · ${priority} priority`,
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });

      onCreated?.(docRef.id);
      onClose();
    } catch (err) {
      setError("Couldn't save the ticket. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.CREATE, 'tickets');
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
      aria-labelledby="new-ticket-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.3)] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-[rgba(242,195,110,0.2)]">
          <div>
            <h2 id="new-ticket-title" className="font-display text-2xl sm:text-3xl font-bold text-[#F4EEDF]">
              Raise a ticket
            </h2>
            <p className="text-xs text-[#B9C1DC]">
              Ticket number is assigned automatically when saved.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new ticket modal"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[#B9C1DC] hover:text-[#F4EEDF] hover:bg-[#001A80] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {!canWrite && (
            <div className="p-3.5 rounded-[10px] bg-[#FFC266]/12 border border-[#FFC266]/35 text-[#FFC266] text-sm">
              You have view-only access. New tickets cannot be saved.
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

          <div>
            <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
              Linked project (optional)
            </label>
            <select
              value={projectId}
              onChange={(e) => handleProjectChange(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
            >
              <option value="">None — standalone ticket</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.projectCode} — {p.customerName}
                </option>
              ))}
            </select>
          </div>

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
                placeholder="Full name or villa name"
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
                placeholder="10+ digits, e.g. +91 98450 00000"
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
              placeholder="Layout, road, Bengaluru locality"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
              >
                {TICKET_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Priority (SLA target)
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
              >
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p} ({PRIORITY_SLA_HOURS[p]}h SLA)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {priority === 'Emergency' && (
            <div
              role="alert"
              className="flex items-start gap-3 p-4 rounded-[12px] bg-[#FF7A6B]/14 border border-[#FF7A6B]/50 text-[#FF7A6B]"
            >
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm font-medium leading-relaxed">
                Person stuck or unsafe lift? Call the site technician now and ask the customer not to force the doors.
              </p>
            </div>
          )}

          <div>
            <div className="text-xs font-medium text-[#B9C1DC] mb-1.5">
              Quick symptoms (optional)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from(
                new Set(
                  ISSUE_GUIDES.filter((g) => g.category === category).flatMap((g) => g.symptoms)
                )
              )
                .slice(0, 12)
                .map((sym) => {
                  const active = symptoms.includes(sym);
                  return (
                    <button
                      key={sym}
                      type="button"
                      onClick={() => {
                        setSymptoms((prev) =>
                          prev.includes(sym)
                            ? prev.filter((s) => s !== sym)
                            : [...prev, sym].slice(0, 10)
                        );
                        if (sym === 'Person inside lift' && !active) {
                          setPriority('Emergency');
                          setLiftUsable('Completely stopped');
                        }
                      }}
                      className={`min-h-[36px] px-3 py-1 rounded-[8px] border text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#F2C36E] text-[#000B3F] border-[#F2C36E] font-medium'
                          : 'bg-[#000B3F] text-[#F4EEDF] border-[rgba(242,195,110,0.22)] hover:border-[#F2C36E]'
                      }`}
                    >
                      {sym}
                    </button>
                  );
                })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Floor affected
              </label>
              <select
                value={floorLevel}
                onChange={(e) => setFloorLevel(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
              >
                <option value="">Optional</option>
                {FLOOR_LEVEL_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Lift status
              </label>
              <select
                value={liftUsable}
                onChange={(e) => setLiftUsable(e.target.value as LiftUsability | '')}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
              >
                <option value="">Optional</option>
                {LIFT_USABILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Error code
              </label>
              <input
                type="text"
                maxLength={LIMITS.errorCode}
                value={errorCode}
                onChange={(e) => setErrorCode(e.target.value)}
                placeholder="e.g. E04"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
              Issue description
            </label>
            <textarea
              rows={3}
              maxLength={LIMITS.description}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the fault, floor level, error code, or survey request…"
              className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Preferred visit date
              </label>
              <input
                type="date"
                min={minDate}
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Time slot
              </label>
              <select
                value={preferredTimeSlot}
                onChange={(e) => setPreferredTimeSlot(e.target.value as TimeSlot)}
                className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#B9C1DC] mb-1.5">
                Technician (optional)
              </label>
              <input
                type="text"
                maxLength={LIMITS.technician}
                value={technician}
                onChange={(e) => setTechnician(e.target.value)}
                placeholder="Sets status to Assigned"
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
              {saving ? 'Saving ticket…' : 'Create ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
