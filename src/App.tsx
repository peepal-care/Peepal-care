import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  LayoutDashboard,
  Wrench,
  FolderKanban,
  Ruler,
  LogOut,
  Users,
  Eye,
  WifiOff,
  ChevronDown,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  isQuotaExceededError,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  DEFAULT_CALCULATOR_SETTINGS,
  LIMITS,
  Project,
  ShaftCalculatorSettings,
  Ticket,
  UserProfile,
  UserRole,
} from './types';
import { PeepalLogo } from './components/PeepalLogo';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { TicketsView } from './components/TicketsView';
import { TicketFormModal, TicketPrefill } from './components/TicketFormModal';
import { TicketDetailModal } from './components/TicketDetailModal';
import { ProjectsView } from './components/ProjectsView';
import { ProjectFormModal } from './components/ProjectFormModal';
import { ProjectDetailModal } from './components/ProjectDetailModal';
import { ShaftCalculatorView } from './components/ShaftCalculatorView';
import { CustomerPortalView } from './components/CustomerPortalView';
import { CustomerTicketModal } from './components/CustomerTicketModal';
import { TeamModal } from './components/TeamModal';

type NavTab = 'dashboard' | 'tickets' | 'projects' | 'calculator';
type SyncState = 'synced' | 'connecting' | 'error';

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'tickets', label: 'Tickets', shortLabel: 'Tickets', icon: Wrench },
  { id: 'projects', label: 'Projects', shortLabel: 'Projects', icon: FolderKanban },
  { id: 'calculator', label: 'Shaft calculator', shortLabel: 'Shaft', icon: Ruler },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileError, setProfileError] = useState('');

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [calcSettings, setCalcSettings] = useState<ShaftCalculatorSettings>(
    DEFAULT_CALCULATOR_SETTINGS
  );

  const [ticketsLoaded, setTicketsLoaded] = useState(false);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [dataTimedOut, setDataTimedOut] = useState(false);
  const [syncError, setSyncError] = useState<string>('');
  const [quotaNotice, setQuotaNotice] = useState(false);

  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [ticketFormOpen, setTicketFormOpen] = useState(false);
  const [ticketPrefill, setTicketPrefill] = useState<TicketPrefill | null>(null);
  const [projectFormOpen, setProjectFormOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const [nowMs, setNowMs] = useState(() => Date.now());
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  // Startup connection check
  useEffect(() => {
    void testConnection();
  }, []);

  // Refresh SLA countdowns every minute
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  // Close user menu on outside click
  useEffect(() => {
    if (!userMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [userMenuOpen]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setTickets([]);
        setProjects([]);
        setTicketsLoaded(false);
        setProjectsLoaded(false);
        setDataTimedOut(false);
        setSyncError('');
        setSelectedTicketId(null);
        setSelectedProjectId(null);
      }
    });
    return unsub;
  }, []);

  // Ensure user profile exists and subscribe to role changes live
  useEffect(() => {
    if (!authReady || !authUser) return;
    let active = true;
    let unsubProfile: (() => void) | undefined;

    const setupProfile = async () => {
      setProfileError('');
      const uid = authUser.uid;
      const email = (authUser.email || '').trim().toLowerCase();
      const displayName = (authUser.displayName || email.split('@')[0] || 'Customer')
        .trim()
        .slice(0, LIMITS.displayName);
      const isOwner =
        email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() && Boolean(authUser.emailVerified);
      const userRef = doc(db, 'users', uid);

      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          // New users default to 'customer' so they can immediately raise & track their own tickets.
          const initialRole: UserRole = isOwner ? 'admin' : 'customer';
          await setDoc(userRef, {
            uid,
            displayName,
            email,
            role: initialRole,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        if (!active) return;
        if (isQuotaExceededError(err)) {
          setQuotaNotice(true);
        }
        setProfileError("Couldn't load your account profile. Check your connection and reload.");
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        } catch {
          // logged
        }
        return;
      }

      if (!active) return;
      unsubProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as UserProfile;
            setProfile({
              ...data,
              role: isOwner ? 'admin' : data.role,
            });
          }
        },
        (err) => {
          if (isQuotaExceededError(err)) setQuotaNotice(true);
          setSyncError('Not saving');
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }
      );
    };

    void setupProfile();
    return () => {
      active = false;
      unsubProfile?.();
    };
  }, [authReady, authUser]);

  const role: UserRole = profile?.role ?? 'customer';
  const isCustomer = role === 'customer';
  const isAdmin = role === 'admin';
  const isStaff = role === 'admin' || role === 'member' || role === 'viewer';
  const canWrite = role === 'admin' || role === 'member';

  // 10-second timeout banner if initial data hasn't arrived
  useEffect(() => {
    if (!profile) {
      setDataTimedOut(false);
      return;
    }
    const allLoaded = isCustomer ? ticketsLoaded : ticketsLoaded && projectsLoaded;
    if (allLoaded) {
      setDataTimedOut(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setDataTimedOut(true);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [profile, isCustomer, ticketsLoaded, projectsLoaded]);

  // Live Firestore subscriptions gated on authenticated profile and role
  useEffect(() => {
    if (!authReady || !authUser || !profile) return;

    if (profile.role === 'customer') {
      // Customers only read their own tickets; sorted client-side to avoid requiring a composite index.
      setProjects([]);
      setProjectsLoaded(true);
      const myTicketsQuery = query(
        collection(db, 'tickets'),
        where('createdByUid', '==', authUser.uid),
        limit(50)
      );
      const unsubMyTickets = onSnapshot(
        myTicketsQuery,
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Ticket, 'id'>),
          }));
          list.sort((a, b) => {
            const am = a.createdAt?.toMillis?.() ?? Date.now();
            const bm = b.createdAt?.toMillis?.() ?? Date.now();
            return bm - am;
          });
          setTickets(list);
          setTicketsLoaded(true);
          setSyncError('');
        },
        (err) => {
          setTicketsLoaded(true);
          if (isQuotaExceededError(err)) setQuotaNotice(true);
          setSyncError('Not saving');
          handleFirestoreError(err, OperationType.LIST, 'tickets');
        }
      );
      return unsubMyTickets;
    }

    // Staff subscriptions: full shared desk
    const ticketsQuery = query(
      collection(db, 'tickets'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const unsubTickets = onSnapshot(
      ticketsQuery,
      (snap) => {
        setTickets(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Ticket, 'id'>) }))
        );
        setTicketsLoaded(true);
        setSyncError('');
      },
      (err) => {
        setTicketsLoaded(true);
        if (isQuotaExceededError(err)) setQuotaNotice(true);
        setSyncError('Not saving');
        handleFirestoreError(err, OperationType.LIST, 'tickets');
      }
    );

    const projectsQuery = query(
      collection(db, 'projects'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubProjects = onSnapshot(
      projectsQuery,
      (snap) => {
        setProjects(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Project, 'id'>) }))
        );
        setProjectsLoaded(true);
        setSyncError('');
      },
      (err) => {
        setProjectsLoaded(true);
        if (isQuotaExceededError(err)) setQuotaNotice(true);
        setSyncError('Not saving');
        handleFirestoreError(err, OperationType.LIST, 'projects');
      }
    );

    const settingsRef = doc(db, 'settings', 'shaftCalculator');
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as ShaftCalculatorSettings;
          if (Array.isArray(data.liftTypes) && data.liftTypes.length > 0 && data.clearances) {
            setCalcSettings(data);
          }
        } else {
          setCalcSettings(DEFAULT_CALCULATOR_SETTINGS);
        }
      },
      (err) => {
        if (isQuotaExceededError(err)) setQuotaNotice(true);
        handleFirestoreError(err, OperationType.GET, 'settings/shaftCalculator');
      }
    );

    return () => {
      unsubTickets();
      unsubProjects();
      unsubSettings();
    };
  }, [authReady, authUser, profile?.uid, profile?.role]);

  const currentUser = useMemo(
    () => ({
      uid: authUser?.uid || '',
      name: profile?.displayName || authUser?.displayName || 'Customer',
      email: profile?.email || authUser?.email || '',
    }),
    [authUser?.uid, authUser?.displayName, authUser?.email, profile?.displayName, profile?.email]
  );

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) || null,
    [tickets, selectedTicketId]
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const syncState: SyncState = syncError
    ? 'error'
    : (isCustomer ? ticketsLoaded : ticketsLoaded && projectsLoaded)
      ? 'synced'
      : 'connecting';

  const syncMeta: Record<SyncState, { color: string; label: string }> = {
    synced: { color: '#6FD9A0', label: 'Saved and synced' },
    connecting: { color: '#FFC266', label: 'Connecting' },
    error: { color: '#FF7A6B', label: 'Not saving' },
  };

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((curr) => (curr === msg ? '' : curr));
    }, 3500);
  };

  const handleOpenRaiseTicket = (prefill?: TicketPrefill | null) => {
    if (!canWrite) {
      showNotice('You have view-only access. Ask an Owner/Admin to grant editing rights.');
      return;
    }
    setTicketPrefill(prefill ?? null);
    setTicketFormOpen(true);
  };

  const handleOpenNewProject = () => {
    if (!canWrite) {
      showNotice('You have view-only access. Ask an Owner/Admin to grant editing rights.');
      return;
    }
    setProjectFormOpen(true);
  };

  const handleSignOut = async () => {
    setUserMenuOpen(false);
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#000B3F] flex flex-col items-center justify-center gap-4 px-6">
        <PeepalLogo size="lg" />
        <p className="text-sm text-[#B9C1DC]">Connecting to Peepal Service Desk…</p>
      </div>
    );
  }

  if (!authUser) {
    return <AuthGate />;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#000B3F] flex flex-col items-center justify-center gap-4 px-6 text-center">
        <PeepalLogo size="lg" />
        <p className="text-sm text-[#B9C1DC]">
          {profileError || 'Preparing your workspace…'}
        </p>
        {profileError && (
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.25)] text-sm cursor-pointer"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    );
  }

  const initials = (profile.displayName || 'P')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleBadgeText =
    role === 'admin'
      ? 'Owner / Admin'
      : role === 'member'
        ? 'Team member'
        : role === 'viewer'
          ? 'Viewer (staff)'
          : 'Customer';

  return (
    <div className="min-h-screen bg-[#000B3F] text-[#F4EEDF] flex flex-col overflow-x-hidden">
      {/* Sticky top bar */}
      <header className="sticky top-0 z-30 bg-[#001670]/95 backdrop-blur-md border-b border-[rgba(242,195,110,0.25)]">
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="text-left cursor-pointer rounded-[8px] shrink-0"
            aria-label={isCustomer ? 'Go to Customer Support Home' : 'Go to Dashboard'}
          >
            <PeepalLogo size="sm" />
          </button>

          {/* Desktop tabs (>= 860px) — staff only */}
          {isStaff && (
            <nav
              aria-label="Main navigation"
              className="desktop-tabs hidden items-center gap-1"
            >
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`min-h-[44px] px-3.5 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#F2C36E] text-[#F2C36E]'
                        : 'border-transparent text-[#B9C1DC] hover:text-[#F4EEDF]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Sync status + Account menu */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div
              className="flex items-center gap-2 text-xs text-[#B9C1DC] shrink-0"
              role="status"
              aria-live="polite"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: syncMeta[syncState].color }}
                aria-hidden="true"
              />
              <span className="hidden sm:inline whitespace-nowrap">
                {syncMeta[syncState].label}
              </span>
            </div>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-label="Account menu"
                className="min-h-[44px] px-2 sm:px-3 py-1.5 rounded-[10px] bg-[#001A80] border border-[rgba(242,195,110,0.25)] hover:border-[#F2C36E] flex items-center gap-2 cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-[#F2C36E]/20 text-[#F2C36E] text-xs font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#B9C1DC]" aria-hidden="true" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-[12px] bg-[#001670] border border-[rgba(242,195,110,0.3)] shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-[rgba(242,195,110,0.18)]">
                    <div className="text-sm font-medium text-[#F4EEDF] truncate">
                      {profile.displayName}
                    </div>
                    <div className="text-xs text-[#B9C1DC] truncate">{profile.email}</div>
                    <div className="text-xs text-[#F2C36E] font-medium mt-1">
                      {roleBadgeText}
                    </div>
                  </div>
                  <div className="p-1.5">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          setTeamModalOpen(true);
                        }}
                        className="w-full min-h-[44px] px-3 py-2 rounded-[8px] text-left text-sm text-[#F4EEDF] hover:bg-[#001A80] flex items-center gap-2.5 cursor-pointer"
                      >
                        <Users className="w-4 h-4 text-[#F2C36E]" />
                        <span>Team & access roles</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="w-full min-h-[44px] px-3 py-2 rounded-[8px] text-left text-sm text-[#FF7A6B] hover:bg-[#001A80] flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Banners */}
      <div className="max-w-[1320px] w-full mx-auto px-4 sm:px-6 space-y-3 pt-4 empty:hidden">
        {role === 'viewer' && (
          <div
            role="status"
            className="flex items-center gap-2.5 px-4 py-3 rounded-[12px] bg-[#FFC266]/12 border border-[#FFC266]/40 text-[#FFC266] text-sm"
          >
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>You have view-only access</span>
          </div>
        )}

        {dataTimedOut && (
          <div
            role="alert"
            className="flex items-center gap-2.5 px-4 py-3 rounded-[12px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
          >
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Saved data can't be reached yet. Check your internet connection — we'll keep trying.
            </span>
          </div>
        )}

        {quotaNotice && (
          <div
            role="alert"
            className="px-4 py-3 rounded-[12px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
          >
            Daily database quota has been reached. Quota resets tomorrow at midnight Pacific time.
          </div>
        )}

        {notice && (
          <div
            role="alert"
            className="px-4 py-3 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.4)] text-[#F4EEDF] text-sm"
          >
            {notice}
          </div>
        )}
      </div>

      {/* Main content */}
      <main
        className={`${
          isStaff ? 'main-content-pad' : 'pb-10'
        } flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8`}
      >
        {isCustomer ? (
          <CustomerPortalView
            tickets={tickets}
            currentUser={currentUser}
            onOpenTicket={(id) => setSelectedTicketId(id)}
          />
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                tickets={tickets}
                projects={projects}
                nowMs={nowMs}
                canWrite={canWrite}
                onRaiseTicket={() => handleOpenRaiseTicket()}
                onNewProject={handleOpenNewProject}
                onOpenTicket={(id) => setSelectedTicketId(id)}
                onViewAllTickets={() => setActiveTab('tickets')}
                onViewAllProjects={() => setActiveTab('projects')}
              />
            )}

            {activeTab === 'tickets' && (
              <TicketsView
                tickets={tickets}
                nowMs={nowMs}
                canWrite={canWrite}
                onRaiseTicket={() => handleOpenRaiseTicket()}
                onOpenTicket={(id) => setSelectedTicketId(id)}
              />
            )}

            {activeTab === 'projects' && (
              <ProjectsView
                projects={projects}
                canWrite={canWrite}
                onNewProject={handleOpenNewProject}
                onOpenProject={(id) => setSelectedProjectId(id)}
              />
            )}

            {activeTab === 'calculator' && (
              <ShaftCalculatorView
                settings={calcSettings}
                isAdmin={isAdmin}
                currentUser={currentUser}
                onRequestSurvey={(summary) =>
                  handleOpenRaiseTicket({
                    category: 'Installation query',
                    description: summary,
                  })
                }
              />
            )}
          </>
        )}
      </main>

      {/* Subtle footer */}
      <footer className={`${isStaff ? 'hidden min-[860px]:block' : 'block'} border-t border-[rgba(242,195,110,0.14)] py-5 px-6 text-center text-xs text-[#B9C1DC]`}>
        Peepal Elevators, Bengaluru · A venture of Peepal Group
      </footer>

      {/* Mobile bottom tab bar (< 860px) — staff only */}
      {isStaff && (
        <nav
          aria-label="Mobile navigation"
          className="mobile-bottom-tabs hidden fixed bottom-0 inset-x-0 z-30 grid-cols-4 bg-[#001670]/98 backdrop-blur-md border-t border-[rgba(242,195,110,0.25)]"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[56px] flex flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium cursor-pointer transition-colors ${
                  active ? 'text-[#F2C36E]' : 'text-[#B9C1DC]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="truncate max-w-full">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Customer Ticket Modal */}
      {isCustomer && (
        <CustomerTicketModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicketId(null)}
          nowMs={nowMs}
          currentUser={currentUser}
        />
      )}

      {/* Staff Modals */}
      {isStaff && (
        <>
          <TicketFormModal
            open={ticketFormOpen}
            onClose={() => {
              setTicketFormOpen(false);
              setTicketPrefill(null);
            }}
            projects={projects}
            prefill={ticketPrefill}
            currentUser={currentUser}
            canWrite={canWrite}
            onCreated={(id) => {
              setSelectedTicketId(id);
            }}
          />

          <TicketDetailModal
            ticket={selectedTicket}
            onClose={() => setSelectedTicketId(null)}
            nowMs={nowMs}
            currentUser={currentUser}
            canWrite={canWrite}
          />

          <ProjectFormModal
            open={projectFormOpen}
            onClose={() => setProjectFormOpen(false)}
            liftTypes={calcSettings.liftTypes}
            currentUser={currentUser}
            canWrite={canWrite}
            onCreated={(id) => {
              setSelectedProjectId(id);
            }}
          />

          <ProjectDetailModal
            project={selectedProject}
            tickets={tickets}
            onClose={() => setSelectedProjectId(null)}
            currentUser={currentUser}
            canWrite={canWrite}
            onRaiseTicketForProject={(projectId) => {
              setSelectedProjectId(null);
              handleOpenRaiseTicket({ projectId });
            }}
            onOpenTicket={(ticketId) => {
              setSelectedProjectId(null);
              setSelectedTicketId(ticketId);
            }}
          />
        </>
      )}

      {isAdmin && (
        <TeamModal
          open={teamModalOpen}
          onClose={() => setTeamModalOpen(false)}
          currentUid={authUser.uid}
        />
      )}
    </div>
  );
}
