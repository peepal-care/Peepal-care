import { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'member' | 'viewer' | 'customer';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const TICKET_CATEGORIES = [
  'Breakdown / lift stuck',
  'Service request',
  'Installation query',
  'Door or noise issue',
  'Billing',
  'AMC renewal',
  'Other',
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_PRIORITIES = ['Emergency', 'High', 'Normal', 'Low'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const PRIORITY_SLA_HOURS: Record<TicketPriority, number> = {
  Emergency: 2,
  High: 24,
  Normal: 72,
  Low: 120,
};

export const PRIORITY_RANK: Record<TicketPriority, number> = {
  Emergency: 0,
  High: 1,
  Normal: 2,
  Low: 3,
};

export const TICKET_STATUSES = [
  'Open',
  'Assigned',
  'Technician on the way',
  'In progress',
  'Waiting for customer',
  'Resolved',
  'Closed',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const OPEN_TICKET_STATUSES: TicketStatus[] = [
  'Open',
  'Assigned',
  'Technician on the way',
  'In progress',
  'Waiting for customer',
];

export const TIME_SLOTS = [
  'Any time',
  'Morning 9–12',
  'Afternoon 12–4',
  'Evening 4–7',
] as const;
export type TimeSlot = (typeof TIME_SLOTS)[number];

export const LIFT_USABILITY_OPTIONS = [
  'Yes, working',
  'Partly working',
  'Completely stopped',
] as const;
export type LiftUsability = (typeof LIFT_USABILITY_OPTIONS)[number];

export const FLOOR_LEVEL_OPTIONS = [
  'Ground / Basement',
  '1st floor',
  '2nd floor',
  '3rd floor',
  '4th floor or above',
  'Between floors',
  'All floors',
  'Not sure',
] as const;

export const CUSTOMER_PROGRESS_STEPS = [
  { key: 'received', label: 'Received', statuses: ['Open'] as TicketStatus[] },
  { key: 'assigned', label: 'Assigned', statuses: ['Assigned'] as TicketStatus[] },
  { key: 'ontheway', label: 'On the way', statuses: ['Technician on the way'] as TicketStatus[] },
  {
    key: 'inprogress',
    label: 'In progress',
    statuses: ['In progress', 'Waiting for customer'] as TicketStatus[],
  },
  { key: 'resolved', label: 'Resolved', statuses: ['Resolved', 'Closed'] as TicketStatus[] },
] as const;

export function getCustomerProgressStepIndex(status: TicketStatus): number {
  const idx = CUSTOMER_PROGRESS_STEPS.findIndex((s) => s.statuses.includes(status));
  return idx === -1 ? 0 : idx;
}

export interface IssueGuide {
  id: string;
  title: string;
  subtitle: string;
  category: TicketCategory;
  defaultPriority: TicketPriority;
  responseNote: string;
  symptoms: string[];
  isEmergencyOption?: boolean;
}

export const ISSUE_GUIDES: IssueGuide[] = [
  {
    id: 'breakdown',
    title: 'Person stuck / Breakdown',
    subtitle: 'Lift stopped, trapped, or not moving',
    category: 'Breakdown / lift stuck',
    defaultPriority: 'Emergency',
    responseNote: 'Target response within 2 hours',
    isEmergencyOption: true,
    symptoms: [
      'Person inside lift',
      'Stopped between floors',
      'No power / blank display',
      'Alarm or bell ringing',
      'Lift not responding to buttons',
      'ARD / battery backup issue',
    ],
  },
  {
    id: 'door',
    title: 'Door problem',
    subtitle: 'Won’t open, close, or closes harshly',
    category: 'Door or noise issue',
    defaultPriority: 'High',
    responseNote: 'Target response within 24 hours',
    symptoms: [
      'Door won’t open',
      'Door won’t close',
      'Stays open on one floor',
      'Sensor not detecting',
      'Slams or hits hard',
      'Keeps beeping',
    ],
  },
  {
    id: 'noise',
    title: 'Noise or vibration',
    subtitle: 'Grinding, rattling, or jerky ride',
    category: 'Door or noise issue',
    defaultPriority: 'High',
    responseNote: 'Target response within 24 hours',
    symptoms: [
      'Scraping sound from door',
      'Rattling on start or stop',
      'Unusual humming in shaft',
      'Shaking while moving',
      'Uneven floor leveling',
      'Motor or brake noise',
    ],
  },
  {
    id: 'controls',
    title: 'Buttons, lights, or fan',
    subtitle: 'Call panel, cabin light, fan, or screen',
    category: 'Service request',
    defaultPriority: 'Normal',
    responseNote: 'Target response within 72 hours',
    symptoms: [
      'Cabin light not working',
      'Fan not working',
      'Floor button stuck or dead',
      'Display not showing floor',
      'Intercom not working',
      'Key switch issue',
    ],
  },
  {
    id: 'service',
    title: 'Routine service / checkup',
    subtitle: 'Scheduled maintenance or safety inspection',
    category: 'Service request',
    defaultPriority: 'Normal',
    responseNote: 'Target response within 72 hours',
    symptoms: [
      'Quarterly maintenance due',
      'Safety sensor check',
      'Pre-festival / event check',
      'General inspection',
      'Oil / lubrication check',
      'Battery health check',
    ],
  },
  {
    id: 'amc',
    title: 'AMC renewal & warranty',
    subtitle: 'Annual contract, coverage, or spare parts',
    category: 'AMC renewal',
    defaultPriority: 'Low',
    responseNote: 'Target response within 5 days',
    symptoms: [
      'Renew my AMC plan',
      'Compare AMC plans',
      'Warranty coverage question',
      'Spare parts quote',
      'Extend existing contract',
    ],
  },
  {
    id: 'billing',
    title: 'Billing or invoice',
    subtitle: 'Payment receipt, GST invoice, or balance',
    category: 'Billing',
    defaultPriority: 'Low',
    responseNote: 'Target response within 5 days',
    symptoms: [
      'Need GST invoice copy',
      'Payment receipt confirmation',
      'Clarify milestone balance',
      'Update billing address / GSTIN',
      'Refund or adjustment query',
    ],
  },
  {
    id: 'installation',
    title: 'Installation & site survey',
    subtitle: 'New lift, shaft civil work, or handover',
    category: 'Installation query',
    defaultPriority: 'Normal',
    responseNote: 'Target response within 72 hours',
    symptoms: [
      'Book a free site survey',
      'Shaft dimensions check',
      'Civil / pit / power query',
      'Material delivery schedule',
      'Handover or licence support',
    ],
  },
  {
    id: 'other',
    title: 'Something else',
    subtitle: 'Any other question or feedback',
    category: 'Other',
    defaultPriority: 'Normal',
    responseNote: 'Target response within 72 hours',
    symptoms: [
      'Cabin finish or glass cleaning',
      'Add / change access card or key',
      'Feedback on technician visit',
      'General enquiry',
    ],
  },
];

export const CUSTOMER_HELP_FAQS = [
  {
    q: 'What should I do if someone is trapped inside the lift?',
    a: 'Stay calm and keep talking to the person inside. Ask them not to force or pry the doors open. Turn off the main lift switch only if advised by our technician, and submit a "Person stuck / Breakdown" alert here right away so our emergency team responds on priority.',
  },
  {
    q: 'The lift stopped during a sudden power cut — is it safe?',
    a: 'Yes. Modern Peepal home lifts include an automatic rescue system that brings the cabin gently to the nearest floor and opens the door when power fails. If the door does not open or power backup seems weak, raise a Breakdown request and mark whether anyone is inside.',
  },
  {
    q: 'What helps a technician fix the issue in a single visit?',
    a: 'Sharing your floor number, whether the lift is still usable, any error code visible on the panel, and a reachable phone number lets our technician bring the right tools and spare parts on the very first visit.',
  },
  {
    q: 'How do I track progress or follow up on my request?',
    a: 'Every request appears live under "My requests" with a 5-step progress tracker (Received → Assigned → On the way → In progress → Resolved). Open any request to see updates, add a reply for our team, or rate the service once finished.',
  },
] as const;

export const PROJECT_STAGES = [
  'Enquiry received',
  'Site survey done',
  'Quotation shared',
  'Order confirmed and advance received',
  'GA drawing approved',
  'Stage 1 material dispatched',
  'Stage 2 material dispatched',
  'Stage 3 material dispatched',
  'Installation in progress',
  'Testing and commissioning',
  'Handover and licence support',
  'Warranty / AMC active',
] as const;

export const PAYMENT_STATUSES = ['Due', 'Invoiced', 'Paid'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const DOOR_TYPES = [
  'Automatic centre opening',
  'Automatic telescopic',
  'Manual swing',
] as const;
export type DoorType = (typeof DOOR_TYPES)[number];

export const DOOR_WIDTHS = [700, 800, 900] as const;
export type DoorWidth = (typeof DOOR_WIDTHS)[number];

export type CounterweightPosition = 'Rear' | 'Side';

export interface Ticket {
  id: string;
  ticketNo: string;
  customerName: string;
  phone: string;
  projectId: string;
  projectCode: string;
  siteAddress: string;
  category: TicketCategory;
  priority: TicketPriority;
  description: string;
  preferredDate: string;
  preferredTimeSlot: TimeSlot;
  technician: string;
  status: TicketStatus;
  rating: number;
  slaHours: number;
  // Optional rich diagnostic fields for smoother customer & technician handoffs
  symptoms?: string[];
  floorLevel?: string;
  liftUsable?: LiftUsability | '';
  personStuck?: boolean;
  errorCode?: string;
  source?: 'Customer portal' | 'Staff desk';
  createdAt?: Timestamp | null;
  createdByUid: string;
  createdByName: string;
  updatedAt?: Timestamp | null;
  updatedByName: string;
}

export interface TicketComment {
  id: string;
  text: string;
  authorUid: string;
  authorName: string;
  createdAt?: Timestamp | null;
}

export interface TicketHistoryItem {
  id: string;
  action: string;
  detail: string;
  authorUid: string;
  authorName: string;
  createdAt?: Timestamp | null;
}

export interface ProjectStage {
  index: number;
  name: string;
  done: boolean;
  doneDate: string;
  plannedDate: string;
}

export interface PaymentMilestone {
  key: string;
  label: string;
  percent: number;
  amount: number;
  dueDate: string;
  status: PaymentStatus;
}

export interface Project {
  id: string;
  projectCode: string;
  customerName: string;
  phone: string;
  siteAddress: string;
  liftType: string;
  stops: number;
  capacity: string;
  orderValue: number;
  projectManager: string;
  leadTechnician: string;
  stages: ProjectStage[];
  payments: PaymentMilestone[];
  currentStageIndex: number;
  progressPercent: number;
  createdAt?: Timestamp | null;
  createdByUid: string;
  createdByName: string;
  updatedAt?: Timestamp | null;
  updatedByName: string;
}

export interface ProjectUpdate {
  id: string;
  text: string;
  kind: 'manual' | 'stage' | 'payment';
  authorUid: string;
  authorName: string;
  createdAt?: Timestamp | null;
}

export interface CapacitySize {
  label: string;
  width: number;
  depth: number;
}

export interface LiftTypeConfig {
  id: string;
  name: string;
  pit: number;
  overhead: number;
  machineRoom: boolean;
  hasCounterweight: boolean;
  isCantilever?: boolean;
  capacities: CapacitySize[];
}

export interface ClearancesConfig {
  side: number;
  rail: number;
  rear: number;
  cwZone: number;
  cantileverRailZone: number;
  doorManual: number;
  doorCentre: number;
  doorTelescopic: number;
}

export interface ShaftCalculatorSettings {
  isSample: boolean;
  liftTypes: LiftTypeConfig[];
  clearances: ClearancesConfig;
  updatedAt?: Timestamp | null;
  updatedByUid?: string;
  updatedByName?: string;
}

// Blueprint-synced field limits
export const LIMITS = {
  displayName: 100,
  customerName: 120,
  phone: 24,
  siteAddress: 300,
  description: 3000,
  technician: 100,
  commentText: 2000,
  updateText: 1500,
  floorLevel: 40,
  errorCode: 30,
  ticketNoPattern: /^TKT-\d{6}-\d{3}$/,
  projectCodePattern: /^PE-\d{4}-\d{4}$/,
} as const;

export const SAMPLE_CLEARANCES: ClearancesConfig = {
  side: 100,
  rail: 150,
  rear: 150,
  cwZone: 260,
  cantileverRailZone: 260,
  doorManual: 120,
  doorCentre: 200,
  doorTelescopic: 230,
};

export const SAMPLE_LIFT_TYPES: LiftTypeConfig[] = [
  {
    id: 'home-mrl-gearless',
    name: 'Home lift (MRL gearless)',
    pit: 150,
    overhead: 2800,
    machineRoom: false,
    hasCounterweight: true,
    capacities: [
      { label: '2p', width: 700, depth: 900 },
      { label: '3p', width: 800, depth: 1000 },
      { label: '4p', width: 900, depth: 1100 },
      { label: '6p', width: 1000, depth: 1250 },
    ],
  },
  {
    id: 'home-belt-drive',
    name: 'Home lift (belt drive, single phase)',
    pit: 150,
    overhead: 2700,
    machineRoom: false,
    hasCounterweight: true,
    capacities: [
      { label: '2p', width: 700, depth: 900 },
      { label: '3p', width: 800, depth: 1000 },
      { label: '4p', width: 900, depth: 1100 },
      { label: '6p', width: 1000, depth: 1250 },
    ],
  },
  {
    id: 'hydraulic-home',
    name: 'Hydraulic home lift',
    pit: 150,
    overhead: 2600,
    machineRoom: false,
    hasCounterweight: false,
    capacities: [
      { label: '2p', width: 700, depth: 900 },
      { label: '3p', width: 800, depth: 1000 },
      { label: '4p', width: 900, depth: 1100 },
      { label: '6p', width: 1000, depth: 1250 },
    ],
  },
  {
    id: 'cantilever-lift',
    name: 'Cantilever lift',
    pit: 200,
    overhead: 2900,
    machineRoom: false,
    hasCounterweight: false,
    isCantilever: true,
    capacities: [
      { label: '2p', width: 700, depth: 900 },
      { label: '3p', width: 800, depth: 1000 },
      { label: '4p', width: 900, depth: 1100 },
      { label: '6p', width: 1000, depth: 1250 },
    ],
  },
  {
    id: 'passenger-mrl',
    name: 'Passenger lift (MRL)',
    pit: 1200,
    overhead: 3800,
    machineRoom: false,
    hasCounterweight: true,
    capacities: [
      { label: '6p', width: 1000, depth: 1250 },
      { label: '8p', width: 1100, depth: 1400 },
      { label: '10p', width: 1350, depth: 1400 },
      { label: '13p', width: 1100, depth: 2100 },
    ],
  },
  {
    id: 'goods-lift',
    name: 'Goods lift',
    pit: 1400,
    overhead: 4200,
    machineRoom: true,
    hasCounterweight: true,
    capacities: [
      { label: '500kg', width: 1100, depth: 1400 },
      { label: '1000kg', width: 1500, depth: 1800 },
      { label: '1500kg', width: 1800, depth: 2200 },
      { label: '2000kg', width: 2000, depth: 2500 },
    ],
  },
];

export const DEFAULT_CALCULATOR_SETTINGS: ShaftCalculatorSettings = {
  isSample: true,
  liftTypes: SAMPLE_LIFT_TYPES,
  clearances: SAMPLE_CLEARANCES,
};

// ===== Formatting helpers (Indian locale) =====

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function formatNumberIN(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toLocaleString('en-IN');
}

export function toDate(value: Timestamp | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof (value as Timestamp).toDate === 'function') {
    return (value as Timestamp).toDate();
  }
  return null;
}

export function formatDateIN(value: Timestamp | Date | string | null | undefined): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (typeof value === 'string') {
    if (!value.trim()) return '—';
    const parts = value.split('-');
    if (parts.length === 3) {
      date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    } else {
      date = new Date(value);
    }
  } else {
    date = toDate(value);
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimeIN(value: Timestamp | Date | null | undefined): string {
  const date = toDate(value);
  if (!date || Number.isNaN(date.getTime())) return '';
  return date
    .toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toLowerCase();
}

export function formatDateTimeIN(value: Timestamp | Date | null | undefined): string {
  const date = toDate(value);
  if (!date || Number.isNaN(date.getTime())) return 'Just now';
  return `${formatDateIN(date)}, ${formatTimeIN(date)}`;
}

export function todayISODate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function offsetISODate(daysFromToday: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTicketNoPrefix(): string {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

export function isOpenStatus(status: TicketStatus): boolean {
  return status !== 'Resolved' && status !== 'Closed';
}

export interface SlaInfo {
  isPast: boolean;
  hoursRemaining: number;
  hoursOverdue: number;
  label: string;
}

export function computeTicketSla(ticket: Ticket, nowMs: number): SlaInfo {
  const created = toDate(ticket.createdAt);
  const baseMs = created ? created.getTime() : nowMs;
  const dueMs = baseMs + (ticket.slaHours || PRIORITY_SLA_HOURS[ticket.priority]) * 3600 * 1000;
  const diffMs = dueMs - nowMs;

  if (diffMs >= 0) {
    const totalMins = Math.ceil(diffMs / 60000);
    if (totalMins < 60) {
      return {
        isPast: false,
        hoursRemaining: totalMins / 60,
        hoursOverdue: 0,
        label: `SLA in ${totalMins}m`,
      };
    }
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    const text = mins > 0 && hrs < 24 ? `${hrs}h ${mins}m` : `${hrs} h`;
    return {
      isPast: false,
      hoursRemaining: totalMins / 60,
      hoursOverdue: 0,
      label: `SLA in ${text}`,
    };
  }

  const overdueMins = Math.floor(Math.abs(diffMs) / 60000);
  if (overdueMins < 60) {
    return {
      isPast: true,
      hoursRemaining: 0,
      hoursOverdue: overdueMins / 60,
      label: `Past SLA by ${Math.max(1, overdueMins)}m`,
    };
  }
  const hrs = Math.floor(overdueMins / 60);
  if (hrs >= 48) {
    const days = Math.floor(hrs / 24);
    return {
      isPast: true,
      hoursRemaining: 0,
      hoursOverdue: overdueMins / 60,
      label: `Past SLA by ${days}d ${hrs % 24}h`,
    };
  }
  const mins = overdueMins % 60;
  const text = mins > 0 && hrs < 24 ? `${hrs}h ${mins}m` : `${hrs}h`;
  return {
    isPast: true,
    hoursRemaining: 0,
    hoursOverdue: overdueMins / 60,
    label: `Past SLA by ${text}`,
  };
}

export function isValidPhoneOptional(phone: string): boolean {
  const trimmed = phone.trim();
  if (!trimmed) return true;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 10 && trimmed.length <= LIMITS.phone;
}

export function isValidPhoneRequired(phone: string): boolean {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 10 && trimmed.length <= LIMITS.phone;
}

export function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

export const SUPPORT_PHONE_DISPLAY = '+91 81474 84242';
export const SUPPORT_PHONE_TEL = 'tel:+918147484242';
export const SUPPORT_WHATSAPP_NUMBER = '918147484242';

export function buildEmergencyWhatsAppHref(details?: {
  ticketNo?: string;
  customerName?: string;
  siteAddress?: string;
  message?: string;
}): string {
  const lines = ['EMERGENCY — Peepal Elevators lift help needed.'];
  if (details?.ticketNo) lines.push(`Ticket: ${details.ticketNo}`);
  if (details?.customerName?.trim()) lines.push(`Name: ${details.customerName.trim()}`);
  if (details?.siteAddress?.trim()) lines.push(`Address: ${details.siteAddress.trim()}`);
  if (details?.message?.trim()) lines.push(`Details: ${details.message.trim()}`);
  return `https://wa.me/${SUPPORT_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}

export function createInitialStages(): ProjectStage[] {
  const today = todayISODate();
  return PROJECT_STAGES.map((name, index) => ({
    index,
    name,
    done: index === 0,
    doneDate: index === 0 ? today : '',
    plannedDate: '',
  }));
}

export function createPaymentMilestones(orderValue: number): PaymentMilestone[] {
  const total = Math.max(0, Math.round(orderValue));
  const p1 = Math.round(total * 0.4);
  const p2 = Math.round(total * 0.3);
  const p3 = Math.round(total * 0.25);
  const p4 = total - (p1 + p2 + p3); // last takes rounding remainder
  return [
    { key: 'advance', label: 'Advance with order', percent: 40, amount: p1, dueDate: '', status: 'Due' },
    { key: 'stage2', label: 'Before Stage 2 dispatch', percent: 30, amount: p2, dueDate: '', status: 'Due' },
    { key: 'stage3', label: 'Before Stage 3 dispatch', percent: 25, amount: p3, dueDate: '', status: 'Due' },
    { key: 'handover', label: 'On handover', percent: 5, amount: p4, dueDate: '', status: 'Due' },
  ];
}

export function computeProjectProgress(stages: ProjectStage[]): {
  doneCount: number;
  progressPercent: number;
  currentStageIndex: number;
} {
  const doneCount = stages.filter((s) => s.done).length;
  const progressPercent = Math.round((doneCount / stages.length) * 100);
  const firstUndone = stages.findIndex((s) => !s.done);
  const currentStageIndex = firstUndone === -1 ? stages.length - 1 : firstUndone;
  return { doneCount, progressPercent, currentStageIndex };
}

export function csvCell(value: string | number | null | undefined): string {
  const raw = String(value ?? '');
  // Guard against spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function formatCapacityLabel(label: string): string {
  if (/^\d+p$/i.test(label)) {
    const n = label.slice(0, -1);
    return `${n} person${n === '1' ? '' : 's'}`;
  }
  return label;
}

export function statusToneClasses(status: TicketStatus): { text: string; bg: string; border: string } {
  switch (status) {
    case 'Open':
      return { text: 'text-[#FFC266]', bg: 'bg-[#FFC266]/12', border: 'border-[#FFC266]/35' };
    case 'Assigned':
    case 'Technician on the way':
    case 'In progress':
      return { text: 'text-[#8DB4FF]', bg: 'bg-[#8DB4FF]/12', border: 'border-[#8DB4FF]/35' };
    case 'Waiting for customer':
      return { text: 'text-[#FFC266]', bg: 'bg-[#FFC266]/12', border: 'border-[#FFC266]/35' };
    case 'Resolved':
    case 'Closed':
      return { text: 'text-[#6FD9A0]', bg: 'bg-[#6FD9A0]/12', border: 'border-[#6FD9A0]/35' };
  }
}

export function priorityToneClasses(priority: TicketPriority): { text: string; bg: string; border: string } {
  switch (priority) {
    case 'Emergency':
      return { text: 'text-[#FF7A6B]', bg: 'bg-[#FF7A6B]/14', border: 'border-[#FF7A6B]/45' };
    case 'High':
      return { text: 'text-[#FFC266]', bg: 'bg-[#FFC266]/12', border: 'border-[#FFC266]/35' };
    case 'Normal':
      return { text: 'text-[#8DB4FF]', bg: 'bg-[#8DB4FF]/12', border: 'border-[#8DB4FF]/35' };
    case 'Low':
      return { text: 'text-[#B9C1DC]', bg: 'bg-[#B9C1DC]/10', border: 'border-[#B9C1DC]/25' };
  }
}
