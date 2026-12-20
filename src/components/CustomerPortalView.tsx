import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import {
  AlertTriangle,
  CheckCircle2,
  DoorOpen,
  FileText,
  HelpCircle,
  MessageCircle,
  Phone,
  Wrench,
  ChevronRight,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  LIMITS,
  PRIORITY_SLA_HOURS,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  Ticket,
  TicketCategory,
  TicketPriority,
  buildEmergencyWhatsAppHref,
  formatDateTimeIN,
  isOpenStatus,
  isValidPhoneRequired,
  getTicketNoPrefix,
  offsetISODate,
  todayISODate,
} from '../types';

interface CustomerPortalViewProps {
  tickets: Ticket[];
  currentUser: { uid: string; name: string; email: string } | null;
  onOpenTicket: (ticketId: string) => void;
  prefillSurveySummary?: string;
  onClearPrefill?: () => void;
}

interface LocalReceipt {
  ticketNo: string;
  category: string;
  createdAtIso: string;
}

const LOCAL_RECEIPTS_KEY = 'peepal_customer_receipts_v1';

function loadLocalReceipts(): LocalReceipt[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_RECEIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

function saveLocalReceipt(receipt: LocalReceipt): LocalReceipt[] {
  const next = [receipt, ...loadLocalReceipts()].slice(0, 10);
  try {
    window.localStorage.setItem(LOCAL_RECEIPTS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

function generatePublicTicketNo(prefix: string): string {
  const arr = new Uint32Array(1);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(arr);
  } else {
    arr[0] = Date.now();
  }
  const suffix = String(arr[0] % 1000).padStart(3, '0');
  return `TKT-${prefix}-${suffix}`;
}

interface SimpleIssueOption {
  id: string;
  label: string;
  hint: string;
  category: TicketCategory;
  priority: TicketPriority;
  icon: React.ComponentType<{ className?: string }>;
  quickPhrases: string[];
  isEmergency?: boolean;
}

const SIMPLE_ISSUES: SimpleIssueOption[] = [
  {
    id: 'stuck',
    label: 'Lift stopped / stuck',
    hint: 'Urgent · 2h response',
    category: 'Breakdown / lift stuck',
    priority: 'Emergency',
    icon: AlertTriangle,
    isEmergency: true,
    quickPhrases: ['Person inside lift', 'Stopped between floors', 'No power / blank screen'],
  },
  {
    id: 'door-noise',
    label: 'Door or noise issue',
    hint: 'High · 24h response',
    category: 'Door or noise issue',
    priority: 'High',
    icon: DoorOpen,
    quickPhrases: ['Door won’t open or close', 'Unusual noise / vibration', 'Jerky movement'],
  },
  {
    id: 'service',
    label: 'Buttons, light, or service',
    hint: 'Routine checkup',
    category: 'Service request',
    priority: 'Normal',
    icon: Wrench,
    quickPhrases: ['Routine service due', 'Button or display issue', 'Light or fan not working'],
  },
  {
    id: 'amc-billing',
    label: 'AMC or billing',
    hint: 'Renewal or invoice',
    category: 'AMC renewal',
    priority: 'Low',
    icon: FileText,
    quickPhrases: ['AMC renewal enquiry', 'Need GST invoice copy', 'Payment receipt query'],
  },
  {
    id: 'other',
    label: 'New lift / other',
    hint: 'Survey or question',
    category: 'Installation query',
    priority: 'Normal',
    icon: HelpCircle,
    quickPhrases: ['Book a site survey', 'Installation status', 'General question'],
  },
];

function getSimpleStatusLabel(status: Ticket['status']): { label: string; color: string } {
  if (status === 'Resolved' || status === 'Closed') {
    return { label: 'Resolved', color: 'text-[#6FD9A0]' };
  }
  if (status === 'Open') {
    return { label: 'Received', color: 'text-[#FFC266]' };
  }
  return { label: 'In progress', color: 'text-[#8DB4FF]' };
}

export const CustomerPortalView: React.FC<CustomerPortalViewProps> = ({
  tickets,
  currentUser,
  onOpenTicket,
  prefillSurveySummary,
  onClearPrefill,
}) => {
  const isGuest = !currentUser;
  const [selectedId, setSelectedId] = useState<string>(SIMPLE_ISSUES[2].id);
  const [customerName, setCustomerName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [description, setDescription] = useState('');
  const [visitChoice, setVisitChoice] = useState<'asap' | 'tomorrow' | 'pick'>('asap');
  const [customDate, setCustomDate] = useState(offsetISODate(2));
  const [localReceipts, setLocalReceipts] = useState<LocalReceipt[]>(() =>
    loadLocalReceipts()
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{
    id: string;
    ticketNo: string;
    isEmergency: boolean;
    canOpenLive: boolean;
    customerName: string;
    siteAddress: string;
    message: string;
  } | null>(null);

  const selectedIssue =
    SIMPLE_ISSUES.find((i) => i.id === selectedId) || SIMPLE_ISSUES[2];
  const minDate = todayISODate();

  useEffect(() => {
    if (!prefillSurveySummary) return;
    setSubmitted(null);
    setSelectedId('other');
    setDescription(prefillSurveySummary.slice(0, LIMITS.description));
    setError('');
    onClearPrefill?.();
    window.setTimeout(() => {
      const formEl = document.getElementById('simple-request-form');
      formEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, [prefillSurveySummary, onClearPrefill]);

  const handleEmergencyPreset = () => {
    setSelectedId('stuck');
    setVisitChoice('asap');
    setDescription((prev) =>
      prev.trim() ? prev : 'Person stuck / lift stopped — please call urgently.'
    );
    setError('');
    const formEl = document.getElementById('simple-request-form');
    formEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleQuickPhrase = (phrase: string) => {
    setDescription((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return phrase;
      if (trimmed.toLowerCase().includes(phrase.toLowerCase())) return prev;
      return `${trimmed}. ${phrase}`;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrim = customerName.trim();
    const phoneTrim = phone.trim();
    const addrTrim = siteAddress.trim();
    const descTrim = description.trim();

    if (!nameTrim) {
      setError('Please enter your name.');
      return;
    }
    if (!isValidPhoneRequired(phoneTrim)) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    if (!addrTrim) {
      setError('Please enter your building name or address.');
      return;
    }

    const chosenDate =
      visitChoice === 'asap'
        ? minDate
        : visitChoice === 'tomorrow'
          ? offsetISODate(1)
          : customDate >= minDate
            ? customDate
            : minDate;

    setSaving(true);
    setError('');

    try {
      const prefix = getTicketNoPrefix();
      let ticketNo: string;

      if (isGuest) {
        ticketNo = generatePublicTicketNo(prefix);
      } else {
        const counterRef = doc(db, 'counters', `ticket_${prefix}`);
        const nextCount = await runTransaction(db, async (tx) => {
          const snap = await tx.get(counterRef);
          const current = snap.exists() ? Number(snap.data().count || 0) : 0;
          const next = current + 1;
          tx.set(counterRef, { count: next, updatedAt: serverTimestamp() });
          return next;
        });
        ticketNo = `TKT-${prefix}-${String(nextCount).padStart(3, '0')}`;
      }

      const priority = selectedIssue.priority;
      const slaHours = PRIORITY_SLA_HOURS[priority];
      const personStuck =
        selectedIssue.id === 'stuck' &&
        descTrim.toLowerCase().includes('person');

      const creatorUid = currentUser ? currentUser.uid : 'public';
      const creatorName = (currentUser ? currentUser.name : nameTrim).slice(
        0,
        LIMITS.displayName
      );

      const docRef = await addDoc(collection(db, 'tickets'), {
        ticketNo,
        customerName: nameTrim.slice(0, LIMITS.customerName),
        phone: phoneTrim.slice(0, LIMITS.phone),
        projectId: '',
        projectCode: '',
        siteAddress: addrTrim.slice(0, LIMITS.siteAddress),
        category: selectedIssue.category,
        priority,
        description: (descTrim || selectedIssue.label).slice(0, LIMITS.description),
        preferredDate: chosenDate,
        preferredTimeSlot: 'Any time',
        technician: '',
        status: 'Open',
        rating: 0,
        slaHours,
        personStuck,
        source: 'Customer portal',
        createdAt: serverTimestamp(),
        createdByUid: creatorUid,
        createdByName: creatorName,
        updatedAt: serverTimestamp(),
        updatedByName: creatorName,
      });

      if (currentUser) {
        await addDoc(collection(db, 'tickets', docRef.id, 'history'), {
          action: 'Ticket created',
          detail: `Submitted via customer portal · ${priority} priority`,
          authorUid: currentUser.uid,
          authorName: creatorName,
          createdAt: serverTimestamp(),
        });
      } else {
        setLocalReceipts(
          saveLocalReceipt({
            ticketNo,
            category: selectedIssue.category,
            createdAtIso: new Date().toISOString(),
          })
        );
      }

      setSubmitted({
        id: docRef.id,
        ticketNo,
        isEmergency: Boolean(selectedIssue.isEmergency),
        canOpenLive: Boolean(currentUser),
        customerName: nameTrim,
        siteAddress: addrTrim,
        message: descTrim || selectedIssue.label,
      });
      setDescription('');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError("Couldn't submit your request. Please check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.CREATE, 'tickets');
      } catch {
        // logged
      }
    } finally {
      setSaving(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-xl mx-auto py-8 space-y-6">
        <div className="rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.3)] p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#6FD9A0]/15 border border-[#6FD9A0]/40 flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7 text-[#6FD9A0]" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#F2C36E] tabular-nums">
              {submitted.ticketNo}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4EEDF] mt-1">
              Request sent
            </h1>
            <p className="text-sm text-[#B9C1DC] mt-2 leading-relaxed">
              Thank you. Our Peepal Elevators service team will call you shortly.
            </p>
          </div>

          {submitted.isEmergency ? (
            <div className="text-left p-4 rounded-[12px] bg-[#FF7A6B]/14 border border-[#FF7A6B]/50 space-y-3">
              <div className="flex items-start gap-3 text-[#FF7A6B] text-sm leading-relaxed">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Please stay calm and do not force the doors open. Keep your phone line free or reach us right now:
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href={SUPPORT_PHONE_TEL}
                  className="min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#FF7A6B] text-[#000B3F] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#ff9083] transition-colors"
                >
                  <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">Call {SUPPORT_PHONE_DISPLAY}</span>
                </a>
                <a
                  href={buildEmergencyWhatsAppHref({
                    ticketNo: submitted.ticketNo,
                    customerName: submitted.customerName,
                    siteAddress: submitted.siteAddress,
                    message: submitted.message,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#6FD9A0] text-[#000B3F] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#84e1af] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Emergency WhatsApp</span>
                </a>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#B9C1DC]">
              Need us sooner? Call{' '}
              <a
                href={SUPPORT_PHONE_TEL}
                className="text-[#F2C36E] font-semibold hover:underline tabular-nums"
              >
                {SUPPORT_PHONE_DISPLAY}
              </a>
            </p>
          )}

          {!submitted.canOpenLive && (
            <p className="text-xs text-[#B9C1DC] leading-relaxed">
              Please keep your reference number{' '}
              <span className="text-[#F2C36E] font-semibold tabular-nums">
                {submitted.ticketNo}
              </span>{' '}
              handy when our team calls you.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {submitted.canOpenLive && (
              <button
                type="button"
                onClick={() => {
                  const id = submitted.id;
                  setSubmitted(null);
                  onOpenTicket(id);
                }}
                className="min-h-[44px] px-6 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] cursor-pointer"
              >
                View request
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubmitted(null)}
              className={`min-h-[44px] px-5 py-2.5 rounded-[12px] text-sm cursor-pointer ${
                submitted.canOpenLive
                  ? 'bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.3)] font-medium'
                  : 'bg-[#F2C36E] text-[#000B3F] font-semibold hover:bg-[#f6cf88]'
              }`}
            >
              Submit another request
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Simple, focused header */}
      <div className="text-center sm:text-left space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4EEDF]">
          Need help with your lift?
        </h1>
        <p className="text-sm text-[#B9C1DC]">
          Pick an issue below, share your contact details, and our team will call you back.
        </p>
      </div>

      {/* Emergency helpline card: click to call, emergency WhatsApp, or prefill form */}
      <div className="rounded-[12px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/45 p-4 space-y-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#FF7A6B] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#FF7A6B]">
              Someone stuck or lift unsafe?
            </div>
            <div className="text-xs text-[#F4EEDF]/85 mt-0.5">
              Call or message us immediately on WhatsApp. Do not force the doors open.
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <a
            href={SUPPORT_PHONE_TEL}
            className="min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#FF7A6B] text-[#000B3F] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#ff9083] transition-colors"
          >
            <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">Call {SUPPORT_PHONE_DISPLAY}</span>
          </a>
          <a
            href={buildEmergencyWhatsAppHref({
              customerName,
              siteAddress,
              message: description,
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 py-2.5 rounded-[10px] bg-[#6FD9A0] text-[#000B3F] font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-[#84e1af] transition-colors"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Emergency WhatsApp</span>
          </a>
        </div>

        <button
          type="button"
          onClick={handleEmergencyPreset}
          className="w-full min-h-[40px] px-3 py-1.5 rounded-[8px] border border-[#FF7A6B]/35 hover:bg-[#FF7A6B]/14 text-xs font-medium text-[#FF7A6B] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
        >
          <span>Or log an emergency ticket below</span>
          <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Single-screen ticket form */}
      <form
        id="simple-request-form"
        onSubmit={handleSubmit}
        className="rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.28)] p-5 sm:p-7 space-y-6"
      >
        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-[10px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
          >
            {error}
          </div>
        )}

        {/* 1. Choose one issue */}
        <div className="space-y-2.5">
          <div className="text-sm font-medium text-[#F4EEDF]">1. What is the issue?</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SIMPLE_ISSUES.map((issue) => {
              const Icon = issue.icon;
              const active = selectedId === issue.id;
              const isEmerg = Boolean(issue.isEmergency);
              return (
                <button
                  key={issue.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(issue.id);
                    if (isEmerg) setVisitChoice('asap');
                  }}
                  className={`min-h-[56px] p-3.5 rounded-[12px] border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                    active
                      ? isEmerg
                        ? 'bg-[#FF7A6B]/20 border-[#FF7A6B] text-[#F4EEDF]'
                        : 'bg-[#001A80] border-[#F2C36E] text-[#F4EEDF]'
                      : 'bg-[#000B3F]/65 border-[rgba(242,195,110,0.2)] text-[#F4EEDF] hover:border-[rgba(242,195,110,0.45)]'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${
                      isEmerg
                        ? 'text-[#FF7A6B]'
                        : active
                          ? 'text-[#F2C36E]'
                          : 'text-[#B9C1DC]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium leading-tight">{issue.label}</div>
                    <div className="text-xs text-[#B9C1DC] mt-0.5">{issue.hint}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Simple details */}
        <div className="space-y-4">
          <div className="text-sm font-medium text-[#F4EEDF]">2. Your details</div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs text-[#B9C1DC] mb-1">
                Name <span className="text-[#FF7A6B]">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.customerName}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Your full name"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-[#B9C1DC] mb-1">
                Phone number <span className="text-[#FF7A6B]">*</span>
              </label>
              <input
                type="tel"
                required
                maxLength={LIMITS.phone}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98450 00000"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#B9C1DC] mb-1">
              Address / building <span className="text-[#FF7A6B]">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.siteAddress}
              value={siteAddress}
              onChange={(e) => setSiteAddress(e.target.value)}
              placeholder="Villa / flat no., road, locality"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs text-[#B9C1DC]">
              Brief message (optional)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {selectedIssue.quickPhrases.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => handleQuickPhrase(phrase)}
                  className="min-h-[34px] px-3 py-1 rounded-[8px] bg-[#000B3F] border border-[rgba(242,195,110,0.22)] hover:border-[#F2C36E] text-xs text-[#B9C1DC] hover:text-[#F4EEDF] cursor-pointer transition-colors"
                >
                  + {phrase}
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              maxLength={LIMITS.description}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell us what happened…"
              className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm resize-y"
            />
          </div>

          {/* Simple visit preference (hidden for emergencies since ASAP is automatic) */}
          {!selectedIssue.isEmergency && (
            <div className="space-y-2">
              <div className="text-xs text-[#B9C1DC]">When should we visit?</div>
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'asap', label: 'As soon as possible' },
                    { id: 'tomorrow', label: 'Tomorrow' },
                    { id: 'pick', label: 'Pick a date' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setVisitChoice(opt.id)}
                    className={`min-h-[40px] px-3.5 py-1.5 rounded-[10px] border text-xs font-medium cursor-pointer transition-colors ${
                      visitChoice === opt.id
                        ? 'bg-[#F2C36E] text-[#000B3F] border-[#F2C36E]'
                        : 'bg-[#000B3F] text-[#F4EEDF] border-[rgba(242,195,110,0.22)] hover:border-[#F2C36E]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                {visitChoice === 'pick' && (
                  <input
                    type="date"
                    min={minDate}
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    aria-label="Choose visit date"
                    className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-xs tabular-nums"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className={`w-full min-h-[50px] px-6 py-3 rounded-[12px] font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            selectedIssue.isEmergency
              ? 'bg-[#FF7A6B] text-[#000B3F] hover:bg-[#ff9083]'
              : 'bg-[#F2C36E] text-[#000B3F] hover:bg-[#f6cf88]'
          }`}
        >
          {saving
            ? 'Sending request…'
            : selectedIssue.isEmergency
              ? 'Send emergency alert'
              : 'Submit request'}
        </button>
      </form>

      {/* Simple list of the user's requests (live when signed in; local receipts when guest) */}
      {!isGuest && tickets.length > 0 && (
        <section aria-label="Your requests" className="space-y-3">
          <h2 className="font-display text-2xl font-bold text-[#F4EEDF]">
            Your requests
          </h2>
          <div className="divide-y divide-[rgba(242,195,110,0.16)] rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)] overflow-hidden">
            {tickets.map((ticket) => {
              const st = getSimpleStatusLabel(ticket.status);
              const open = isOpenStatus(ticket.status);
              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onOpenTicket(ticket.id)}
                  className="w-full text-left px-4 sm:px-5 py-4 hover:bg-[#001A80] transition-colors flex items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#B9C1DC]">
                      <span className="font-semibold text-[#F2C36E] tabular-nums">
                        {ticket.ticketNo}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDateTimeIN(ticket.createdAt)}</span>
                    </div>
                    <div className="text-sm font-medium text-[#F4EEDF] mt-0.5 truncate">
                      {ticket.category}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs font-semibold ${st.color}`}>
                      {st.label}
                      {!open && ticket.rating > 0 ? ` · ${ticket.rating} ★` : ''}
                    </span>
                    <ChevronRight className="w-4 h-4 text-[#B9C1DC]" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {isGuest && localReceipts.length > 0 && (
        <section aria-label="Recent requests on this device" className="space-y-3">
          <div className="space-y-0.5">
            <h2 className="font-display text-2xl font-bold text-[#F4EEDF]">
              Recent requests on this device
            </h2>
            <p className="text-xs text-[#B9C1DC]">
              Reference numbers saved on this browser for your convenience.
            </p>
          </div>
          <div className="divide-y divide-[rgba(242,195,110,0.16)] rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)] overflow-hidden">
            {localReceipts.map((r, idx) => (
              <div
                key={`${r.ticketNo}-${idx}`}
                className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#B9C1DC]">
                    <span className="font-semibold text-[#F2C36E] tabular-nums">
                      {r.ticketNo}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatDateTimeIN(new Date(r.createdAtIso))}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-[#F4EEDF] mt-0.5 truncate">
                    {r.category}
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#6FD9A0] shrink-0">
                  Sent
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
