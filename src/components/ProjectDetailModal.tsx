import React, { useEffect, useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { Check, Phone, Plus, Send, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  LIMITS,
  PAYMENT_STATUSES,
  PaymentMilestone,
  PaymentStatus,
  Project,
  ProjectUpdate,
  Ticket,
  computeProjectProgress,
  formatCapacityLabel,
  formatDateIN,
  formatDateTimeIN,
  formatINR,
  priorityToneClasses,
  sanitizeTelHref,
  statusToneClasses,
  todayISODate,
} from '../types';

type ProjectTab = 'stages' | 'payments' | 'updates' | 'tickets';

interface ProjectDetailModalProps {
  project: Project | null;
  tickets: Ticket[];
  onClose: () => void;
  currentUser: { uid: string; name: string };
  canWrite: boolean;
  onRaiseTicketForProject: (projectId: string) => void;
  onOpenTicket: (ticketId: string) => void;
}

export const ProjectDetailModal: React.FC<ProjectDetailModalProps> = ({
  project,
  tickets,
  onClose,
  currentUser,
  canWrite,
  onRaiseTicketForProject,
  onOpenTicket,
}) => {
  const [activeTab, setActiveTab] = useState<ProjectTab>('stages');
  const [updates, setUpdates] = useState<ProjectUpdate[]>([]);
  const [updateDraft, setUpdateDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const projectId = project?.id ?? null;

  useEffect(() => {
    setActiveTab('stages');
    setUpdateDraft('');
    setError('');
  }, [projectId]);

  useEffect(() => {
    if (!projectId) {
      setUpdates([]);
      return;
    }
    const q = query(
      collection(db, 'projects', projectId, 'updates'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setUpdates(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectUpdate, 'id'>) }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `projects/${projectId}/updates`);
      }
    );
    return unsub;
  }, [projectId]);

  const projectTickets = useMemo(() => {
    if (!projectId) return [];
    return tickets.filter((t) => t.projectId === projectId);
  }, [tickets, projectId]);

  if (!project) return null;

  const receivedAmount = project.payments
    .filter((m) => m.status === 'Paid')
    .reduce((sum, m) => sum + m.amount, 0);

  const blockIfViewer = (): boolean => {
    if (!canWrite) {
      setError('You have view-only access. Ask an Owner/Admin to grant editing permissions.');
      return true;
    }
    return false;
  };

  const handleToggleStage = async (stageIndex: number) => {
    if (blockIfViewer()) return;
    const today = todayISODate();
    const nextStages = project.stages.map((s) => {
      if (s.index !== stageIndex) return s;
      const nextDone = !s.done;
      return { ...s, done: nextDone, doneDate: nextDone ? today : '' };
    });
    const toggledStage = nextStages[stageIndex];
    const { progressPercent, currentStageIndex } = computeProjectProgress(nextStages);

    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(db, 'projects', project.id), {
        stages: nextStages,
        progressPercent,
        currentStageIndex,
        updatedAt: serverTimestamp(),
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });
      await addDoc(collection(db, 'projects', project.id, 'updates'), {
        text: toggledStage.done
          ? `Stage ${stageIndex + 1} completed: ${toggledStage.name}`
          : `Stage ${stageIndex + 1} reopened: ${toggledStage.name}`,
        kind: 'stage',
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      setError("Couldn't update that stage. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}`);
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePlannedDateChange = async (stageIndex: number, plannedDate: string) => {
    if (blockIfViewer()) return;
    const nextStages = project.stages.map((s) =>
      s.index === stageIndex ? { ...s, plannedDate } : s
    );
    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(db, 'projects', project.id), {
        stages: nextStages,
        updatedAt: serverTimestamp(),
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });
    } catch (err) {
      setError("Couldn't save the planned date. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}`);
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePaymentUpdate = async (
    milestone: PaymentMilestone,
    patch: Partial<Pick<PaymentMilestone, 'status' | 'dueDate'>>
  ) => {
    if (blockIfViewer()) return;
    const nextPayments = project.payments.map((m) =>
      m.key === milestone.key ? { ...m, ...patch } : m
    );
    const becamePaid = patch.status === 'Paid' && milestone.status !== 'Paid';

    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(db, 'projects', project.id), {
        payments: nextPayments,
        updatedAt: serverTimestamp(),
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });
      if (becamePaid) {
        await addDoc(collection(db, 'projects', project.id, 'updates'), {
          text: `Payment received: ${milestone.label} (${formatINR(milestone.amount)}).`,
          kind: 'payment',
          authorUid: currentUser.uid,
          authorName: currentUser.name.slice(0, LIMITS.displayName),
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      setError("Couldn't update the payment milestone. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.UPDATE, `projects/${project.id}`);
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePostUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (blockIfViewer()) return;
    const text = updateDraft.trim().slice(0, LIMITS.updateText);
    if (!text) return;
    setSaving(true);
    setError('');
    try {
      await addDoc(collection(db, 'projects', project.id, 'updates'), {
        text,
        kind: 'manual',
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });
      setUpdateDraft('');
    } catch (err) {
      setError("Couldn't post the site update. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.CREATE, `projects/${project.id}/updates`);
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#00051F]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.3)] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-[rgba(242,195,110,0.2)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#B9C1DC]">
              <span className="font-semibold text-[#F2C36E] tabular-nums">
                {project.projectCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{project.liftType}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {project.stops} stops · {formatCapacityLabel(project.capacity)}
              </span>
            </div>
            <h2
              id="project-detail-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#F4EEDF] mt-1"
            >
              {project.customerName}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#B9C1DC] mt-1">
              {project.phone && (
                <a
                  href={sanitizeTelHref(project.phone)}
                  className="inline-flex items-center gap-1 text-[#F2C36E] hover:underline tabular-nums"
                >
                  <Phone className="w-3 h-3" aria-hidden="true" />
                  <span>{project.phone}</span>
                </a>
              )}
              {project.siteAddress && <span>{project.siteAddress}</span>}
              <span>PM: {project.projectManager || 'Unassigned'}</span>
              <span>Lead tech: {project.leadTechnician || 'Unassigned'}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project details"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[#B9C1DC] hover:text-[#F4EEDF] hover:bg-[#001A80] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 px-5 sm:px-6 py-4 bg-[#001A80] border-b border-[rgba(242,195,110,0.2)]">
          <div>
            <div className="text-xs text-[#B9C1DC]">Progress</div>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-lg font-semibold text-[#F2C36E] tabular-nums">
                {project.progressPercent}%
              </span>
              <div className="flex-1 h-2 rounded-full bg-[#000B3F] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    project.progressPercent === 100 ? 'bg-[#6FD9A0]' : 'bg-[#F2C36E]'
                  }`}
                  style={{ width: `${Math.max(4, project.progressPercent)}%` }}
                />
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs text-[#B9C1DC]">Order value (incl. GST)</div>
            <div className="text-lg font-semibold text-[#F4EEDF] tabular-nums mt-0.5">
              {formatINR(project.orderValue)}
            </div>
          </div>

          <div>
            <div className="text-xs text-[#B9C1DC]">Payments collected</div>
            <div className="text-lg font-semibold text-[#6FD9A0] tabular-nums mt-0.5">
              Received {formatINR(receivedAmount)} of {formatINR(project.orderValue)}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Project sections"
          className="flex items-center gap-1 px-5 sm:px-6 pt-3 border-b border-[rgba(242,195,110,0.2)] overflow-x-auto"
        >
          {(
            [
              { id: 'stages', label: 'Stages' },
              { id: 'payments', label: 'Payments' },
              { id: 'updates', label: `Site updates (${updates.length})` },
              { id: 'tickets', label: `Tickets (${projectTickets.length})` },
            ] as { id: ProjectTab; label: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] px-4 py-2 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#F2C36E] text-[#F2C36E]'
                    : 'border-transparent text-[#B9C1DC] hover:text-[#F4EEDF]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-[10px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
            >
              {error}
            </div>
          )}

          {/* Stages tab */}
          {activeTab === 'stages' && (
            <div className="space-y-2.5">
              {project.stages.map((stage) => {
                const isCurrent =
                  !stage.done && stage.index === project.currentStageIndex;
                return (
                  <div
                    key={stage.index}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[12px] border transition-colors ${
                      isCurrent
                        ? 'bg-[#001A80] border-[#F2C36E]/60'
                        : 'bg-[#000B3F]/50 border-[rgba(242,195,110,0.18)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        disabled={saving || !canWrite}
                        onClick={() => handleToggleStage(stage.index)}
                        aria-label={`${stage.done ? 'Mark undone' : 'Mark done'}: ${stage.name}`}
                        className={`w-10 h-10 shrink-0 rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          stage.done
                            ? 'bg-[#6FD9A0] border-[#6FD9A0] text-[#000B3F]'
                            : isCurrent
                              ? 'border-[#F2C36E] text-[#F2C36E] hover:bg-[#F2C36E]/15'
                              : 'border-[rgba(242,195,110,0.35)] text-transparent hover:border-[#F2C36E]'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[2.6]" />
                      </button>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F4EEDF]">
                          <span className="text-[#B9C1DC] tabular-nums mr-1.5">
                            {String(stage.index + 1).padStart(2, '0')}.
                          </span>
                          {stage.name}
                          {isCurrent && (
                            <span className="ml-2 text-xs text-[#F2C36E] font-medium">
                              Current stage
                            </span>
                          )}
                        </div>
                        {stage.done && stage.doneDate && (
                          <div className="text-xs text-[#6FD9A0] tabular-nums mt-0.5">
                            Done {formatDateIN(stage.doneDate)}
                          </div>
                        )}
                      </div>
                    </div>

                    {!stage.done && (
                      <div className="flex items-center gap-2 pl-[52px] sm:pl-0 shrink-0">
                        <label className="text-xs text-[#B9C1DC] whitespace-nowrap">
                          Planned:
                        </label>
                        <input
                          type="date"
                          disabled={saving || !canWrite}
                          value={stage.plannedDate}
                          onChange={(e) =>
                            handlePlannedDateChange(stage.index, e.target.value)
                          }
                          aria-label={`Planned date for ${stage.name}`}
                          className="min-h-[40px] px-2.5 py-1.5 rounded-[8px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-xs tabular-nums disabled:opacity-50"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Payments tab */}
          {activeTab === 'payments' && (
            <div className="overflow-x-auto rounded-[12px] border border-[rgba(242,195,110,0.2)]">
              <table className="w-full min-w-[600px] text-sm text-left border-collapse">
                <thead className="bg-[#001A80] text-xs text-[#B9C1DC]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Milestone</th>
                    <th className="py-3 px-3 font-medium text-right">%</th>
                    <th className="py-3 px-3 font-medium text-right">Amount</th>
                    <th className="py-3 px-3 font-medium">Due date</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(242,195,110,0.16)] bg-[#000B3F]/40">
                  {project.payments.map((m) => (
                    <tr key={m.key}>
                      <td className="py-3 px-4 text-[#F4EEDF] font-medium">{m.label}</td>
                      <td className="py-3 px-3 text-right text-[#B9C1DC] tabular-nums">
                        {m.percent}%
                      </td>
                      <td className="py-3 px-3 text-right text-[#F4EEDF] font-medium tabular-nums">
                        {formatINR(m.amount)}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="date"
                          disabled={saving || !canWrite}
                          value={m.dueDate}
                          onChange={(e) =>
                            handlePaymentUpdate(m, { dueDate: e.target.value })
                          }
                          aria-label={`Due date for ${m.label}`}
                          className="min-h-[40px] px-2.5 py-1.5 rounded-[8px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-xs tabular-nums disabled:opacity-50"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={saving || !canWrite}
                          value={m.status}
                          onChange={(e) =>
                            handlePaymentUpdate(m, {
                              status: e.target.value as PaymentStatus,
                            })
                          }
                          aria-label={`Status for ${m.label}`}
                          className={`min-h-[40px] px-3 py-1.5 rounded-[8px] border text-xs font-medium cursor-pointer disabled:opacity-50 ${
                            m.status === 'Paid'
                              ? 'bg-[#6FD9A0]/15 border-[#6FD9A0]/40 text-[#6FD9A0]'
                              : m.status === 'Invoiced'
                                ? 'bg-[#8DB4FF]/15 border-[#8DB4FF]/40 text-[#8DB4FF]'
                                : 'bg-[#000B3F] border-[rgba(242,195,110,0.3)] text-[#FFC266]'
                          }`}
                        >
                          {PAYMENT_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-[#000B3F] text-[#F4EEDF]">
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Site updates tab */}
          {activeTab === 'updates' && (
            <div className="space-y-4">
              <form onSubmit={handlePostUpdate} className="space-y-2">
                <textarea
                  rows={3}
                  maxLength={LIMITS.updateText}
                  disabled={!canWrite}
                  value={updateDraft}
                  onChange={(e) => setUpdateDraft(e.target.value)}
                  placeholder={
                    canWrite
                      ? 'Post a site update (material arrival, shaft readiness, handover notes)…'
                      : 'View-only access'
                  }
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm resize-y disabled:opacity-60"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || !canWrite || !updateDraft.trim()}
                    className="min-h-[44px] px-5 py-2 rounded-[10px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#f6cf88] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                    <span>Post update</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {updates.length === 0 ? (
                  <p className="text-sm text-[#B9C1DC] py-4 text-center">
                    No site updates yet.
                  </p>
                ) : (
                  updates.map((upd) => (
                    <div
                      key={upd.id}
                      className="p-3.5 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.18)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B9C1DC] mb-1">
                        <span className="font-medium text-[#F2C36E]">
                          {upd.authorName}
                          {upd.kind !== 'manual' && (
                            <span className="text-[#B9C1DC] font-normal ml-2">
                              · {upd.kind === 'payment' ? 'Payment' : 'Stage update'}
                            </span>
                          )}
                        </span>
                        <span className="tabular-nums">{formatDateTimeIN(upd.createdAt)}</span>
                      </div>
                      <p className="text-sm text-[#F4EEDF] whitespace-pre-wrap leading-relaxed">
                        {upd.text}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Linked tickets tab */}
          {activeTab === 'tickets' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onRaiseTicketForProject(project.id)}
                  className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#f6cf88] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Raise a ticket for this project</span>
                </button>
              </div>

              {projectTickets.length === 0 ? (
                <p className="text-sm text-[#B9C1DC] py-6 text-center">
                  No service tickets linked to {project.projectCode} yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {projectTickets.map((t) => {
                    const pTone = priorityToneClasses(t.priority);
                    const sTone = statusToneClasses(t.status);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onOpenTicket(t.id)}
                        className="w-full text-left p-4 rounded-[12px] bg-[#001A80] hover:bg-[#002096] border border-[rgba(242,195,110,0.2)] transition-colors cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-[#F2C36E] tabular-nums">
                              {t.ticketNo}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-[8px] border font-medium ${pTone.text} ${pTone.bg} ${pTone.border}`}
                            >
                              {t.priority}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-[8px] border font-medium ${sTone.text} ${sTone.bg} ${sTone.border}`}
                            >
                              {t.status}
                            </span>
                          </div>
                          <span className="text-xs text-[#B9C1DC] tabular-nums">
                            {formatDateTimeIN(t.createdAt)}
                          </span>
                        </div>
                        <div className="text-sm text-[#F4EEDF] mt-1.5">
                          {t.category}
                          {t.technician ? ` · Tech: ${t.technician}` : ' · Unassigned'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
