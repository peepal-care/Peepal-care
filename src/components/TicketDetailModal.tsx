import React, { useEffect, useState } from 'react';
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
import { Phone, Star, X, AlertTriangle, Send, History } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  LIMITS,
  TICKET_STATUSES,
  Ticket,
  TicketComment,
  TicketHistoryItem,
  TicketStatus,
  computeTicketSla,
  formatDateIN,
  formatDateTimeIN,
  isOpenStatus,
  priorityToneClasses,
  sanitizeTelHref,
  statusToneClasses,
} from '../types';

interface TicketDetailModalProps {
  ticket: Ticket | null;
  onClose: () => void;
  nowMs: number;
  currentUser: { uid: string; name: string };
  canWrite: boolean;
}

export const TicketDetailModal: React.FC<TicketDetailModalProps> = ({
  ticket,
  onClose,
  nowMs,
  currentUser,
  canWrite,
}) => {
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [history, setHistory] = useState<TicketHistoryItem[]>([]);
  const [noteDraft, setNoteDraft] = useState('');
  const [techDraft, setTechDraft] = useState('');
  const [techDirty, setTechDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const ticketId = ticket?.id ?? null;

  // Reset local drafts only when switching to a different ticket
  useEffect(() => {
    setNoteDraft('');
    setTechDirty(false);
    setTechDraft(ticket?.technician ?? '');
    setError('');
  }, [ticketId]);

  // Sync technician draft from remote ONLY while user is not editing it
  useEffect(() => {
    if (!techDirty && ticket) {
      setTechDraft(ticket.technician);
    }
  }, [ticket?.technician, techDirty]);

  // Live subscribe to comments and history subcollections
  useEffect(() => {
    if (!ticketId) {
      setComments([]);
      setHistory([]);
      return;
    }

    const commentsQuery = query(
      collection(db, 'tickets', ticketId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(150)
    );
    const unsubComments = onSnapshot(
      commentsQuery,
      (snap) => {
        setComments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TicketComment, 'id'>) }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `tickets/${ticketId}/comments`);
      }
    );

    const historyQuery = query(
      collection(db, 'tickets', ticketId, 'history'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const unsubHistory = onSnapshot(
      historyQuery,
      (snap) => {
        setHistory(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TicketHistoryItem, 'id'>) }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `tickets/${ticketId}/history`);
      }
    );

    return () => {
      unsubComments();
      unsubHistory();
    };
  }, [ticketId]);

  if (!ticket) return null;

  const pTone = priorityToneClasses(ticket.priority);
  const sTone = statusToneClasses(ticket.status);
  const open = isOpenStatus(ticket.status);
  const sla = open ? computeTicketSla(ticket, nowMs) : null;
  const canRate = ticket.status === 'Resolved' || ticket.status === 'Closed';

  const blockIfViewer = (): boolean => {
    if (!canWrite) {
      setError('You have view-only access. Ask an Owner/Admin to grant editing permissions.');
      return true;
    }
    return false;
  };

  const handleStatusChange = async (nextStatus: TicketStatus) => {
    if (blockIfViewer() || nextStatus === ticket.status) return;
    setSaving(true);
    setError('');
    try {
      const prevStatus = ticket.status;
      await updateDoc(doc(db, 'tickets', ticket.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });
      await addDoc(collection(db, 'tickets', ticket.id, 'history'), {
        action: 'Status changed',
        detail: `${prevStatus} → ${nextStatus}`,
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      setError("Couldn't update the ticket status. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticket.id}`);
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTechnician = async () => {
    if (blockIfViewer()) return;
    const nextTech = techDraft.trim().slice(0, LIMITS.technician);
    if (nextTech === ticket.technician) {
      setTechDirty(false);
      return;
    }
    setSaving(true);
    setError('');
    try {
      const prevTech = ticket.technician || 'Unassigned';
      const labelNext = nextTech || 'Unassigned';
      const shouldAssign = Boolean(nextTech) && ticket.status === 'Open';

      await updateDoc(doc(db, 'tickets', ticket.id), {
        technician: nextTech,
        ...(shouldAssign ? { status: 'Assigned' } : {}),
        updatedAt: serverTimestamp(),
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });
      await addDoc(collection(db, 'tickets', ticket.id, 'history'), {
        action: 'Technician updated',
        detail: shouldAssign
          ? `${prevTech} → ${labelNext} (status moved to Assigned)`
          : `${prevTech} → ${labelNext}`,
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });
      setTechDirty(false);
    } catch (err) {
      setError("Couldn't update the technician. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticket.id}`);
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRating = async (stars: number) => {
    if (blockIfViewer()) return;
    setSaving(true);
    setError('');
    try {
      await updateDoc(doc(db, 'tickets', ticket.id), {
        rating: stars,
        updatedAt: serverTimestamp(),
        updatedByName: currentUser.name.slice(0, LIMITS.displayName),
      });
      await addDoc(collection(db, 'tickets', ticket.id, 'history'), {
        action: 'Rating recorded',
        detail: `Customer service rated ${stars} / 5 stars`,
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      setError("Couldn't save the rating. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticket.id}`);
      } catch {
        // already logged
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (blockIfViewer()) return;
    const text = noteDraft.trim().slice(0, LIMITS.commentText);
    if (!text) return;
    setSaving(true);
    setError('');
    try {
      await addDoc(collection(db, 'tickets', ticket.id, 'comments'), {
        text,
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });
      setNoteDraft('');
    } catch (err) {
      setError("Couldn't post the note. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.CREATE, `tickets/${ticket.id}/comments`);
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
      aria-labelledby="ticket-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.3)] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-[rgba(242,195,110,0.2)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-[#F2C36E] tabular-nums">{ticket.ticketNo}</span>
              <span
                className={`px-2 py-0.5 rounded-[8px] border font-medium ${pTone.text} ${pTone.bg} ${pTone.border}`}
              >
                {ticket.priority}
              </span>
              <span
                className={`px-2 py-0.5 rounded-[8px] border font-medium ${sTone.text} ${sTone.bg} ${sTone.border}`}
              >
                {ticket.status}
              </span>
              {sla && (
                <span
                  className={`font-semibold tabular-nums ${
                    sla.isPast ? 'text-[#FF7A6B]' : 'text-[#8DB4FF]'
                  }`}
                >
                  {sla.label}
                </span>
              )}
            </div>
            <h2
              id="ticket-detail-title"
              className="font-display text-2xl sm:text-3xl font-bold text-[#F4EEDF] mt-1"
            >
              {ticket.customerName}
            </h2>
            <p className="text-xs text-[#B9C1DC] mt-0.5 tabular-nums">
              {ticket.category} · Created {formatDateTimeIN(ticket.createdAt)} by {ticket.createdByName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close ticket details"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[#B9C1DC] hover:text-[#F4EEDF] hover:bg-[#001A80] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-[10px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
            >
              {error}
            </div>
          )}

          {ticket.priority === 'Emergency' && open && (
            <div className="flex items-start gap-3 p-4 rounded-[12px] bg-[#FF7A6B]/14 border border-[#FF7A6B]/50 text-[#FF7A6B]">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm font-medium leading-relaxed">
                Person stuck or unsafe lift? Call the site technician now and ask the customer not to force the doors.
              </p>
            </div>
          )}

          {ticket.personStuck && open && (
            <div className="flex items-start gap-3 p-4 rounded-[12px] bg-[#FF7A6B]/20 border border-[#FF7A6B] text-[#FF7A6B]">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-sm font-semibold leading-relaxed">
                Reporter indicated someone is trapped inside the lift. Call the customer immediately and dispatch the nearest technician.
              </p>
            </div>
          )}

          {/* Core info grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.2)] text-sm">
            <div>
              <div className="text-xs text-[#B9C1DC]">Phone</div>
              {ticket.phone ? (
                <a
                  href={sanitizeTelHref(ticket.phone)}
                  className="inline-flex items-center gap-1.5 text-[#F2C36E] hover:underline font-medium mt-0.5 tabular-nums min-h-[36px]"
                >
                  <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{ticket.phone}</span>
                </a>
              ) : (
                <div className="text-[#F4EEDF] mt-0.5">Not provided</div>
              )}
            </div>
            <div>
              <div className="text-xs text-[#B9C1DC]">Linked project</div>
              <div className="text-[#F4EEDF] mt-0.5 tabular-nums">
                {ticket.projectCode || 'None'}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#B9C1DC]">Preferred visit</div>
              <div className="text-[#F4EEDF] mt-0.5 tabular-nums">
                {ticket.preferredDate ? formatDateIN(ticket.preferredDate) : 'No date set'} ·{' '}
                {ticket.preferredTimeSlot}
              </div>
            </div>
            {(ticket.floorLevel || ticket.liftUsable || ticket.errorCode || ticket.source) && (
              <>
                {ticket.floorLevel && (
                  <div>
                    <div className="text-xs text-[#B9C1DC]">Floor affected</div>
                    <div className="text-[#F4EEDF] mt-0.5">{ticket.floorLevel}</div>
                  </div>
                )}
                {ticket.liftUsable && (
                  <div>
                    <div className="text-xs text-[#B9C1DC]">Lift status</div>
                    <div className="text-[#F4EEDF] mt-0.5">{ticket.liftUsable}</div>
                  </div>
                )}
                {ticket.errorCode && (
                  <div>
                    <div className="text-xs text-[#B9C1DC]">Error code</div>
                    <div className="text-[#F4EEDF] mt-0.5 tabular-nums">{ticket.errorCode}</div>
                  </div>
                )}
              </>
            )}
            <div className="sm:col-span-2 lg:col-span-3">
              <div className="text-xs text-[#B9C1DC]">Site address</div>
              <div className="text-[#F4EEDF] mt-0.5">{ticket.siteAddress || 'Not provided'}</div>
            </div>
            {ticket.symptoms && ticket.symptoms.length > 0 && (
              <div className="sm:col-span-2 lg:col-span-3">
                <div className="text-xs text-[#B9C1DC] mb-1">Reported symptoms</div>
                <div className="text-[#F2C36E] text-xs font-medium">
                  {ticket.symptoms.join(' · ')}
                </div>
              </div>
            )}
            {ticket.description && (
              <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-[rgba(242,195,110,0.16)]">
                <div className="text-xs text-[#B9C1DC] mb-1">
                  Issue description{ticket.source ? ` · via ${ticket.source}` : ''}
                </div>
                <p className="text-[#F4EEDF] whitespace-pre-wrap leading-relaxed text-sm">
                  {ticket.description}
                </p>
              </div>
            )}
          </div>

          {/* One-tap status buttons */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-[#B9C1DC]">Update status</div>
            <div className="flex flex-wrap gap-2">
              {TICKET_STATUSES.map((st) => {
                const active = st === ticket.status;
                return (
                  <button
                    key={st}
                    type="button"
                    disabled={saving || !canWrite}
                    onClick={() => handleStatusChange(st)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-[10px] text-xs font-medium border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-[#F2C36E] text-[#000B3F] border-[#F2C36E]'
                        : 'bg-[#000B3F] text-[#F4EEDF] border-[rgba(242,195,110,0.25)] hover:border-[#F2C36E]'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Technician & rating */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.2)] space-y-2">
              <label htmlFor="ticket-tech-input" className="block text-xs font-medium text-[#B9C1DC]">
                Assigned technician
              </label>
              <div className="flex gap-2">
                <input
                  id="ticket-tech-input"
                  type="text"
                  maxLength={LIMITS.technician}
                  disabled={!canWrite}
                  value={techDraft}
                  onChange={(e) => {
                    setTechDraft(e.target.value);
                    setTechDirty(true);
                  }}
                  placeholder="Enter technician name"
                  className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm disabled:opacity-60"
                />
                <button
                  type="button"
                  disabled={saving || !canWrite || techDraft.trim() === ticket.technician}
                  onClick={handleSaveTechnician}
                  className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="p-4 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.2)] space-y-2">
              <div className="text-xs font-medium text-[#B9C1DC]">
                Service rating {canRate ? '' : '(available once Resolved / Closed)'}
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = ticket.rating >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      disabled={!canRate || saving || !canWrite}
                      onClick={() => handleRating(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className="min-w-[44px] min-h-[44px] rounded-[10px] flex items-center justify-center border border-[rgba(242,195,110,0.2)] bg-[#000B3F] hover:border-[#F2C36E] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          filled ? 'fill-[#F2C36E] text-[#F2C36E]' : 'text-[#B9C1DC]'
                        }`}
                      />
                    </button>
                  );
                })}
                {ticket.rating > 0 && (
                  <span className="ml-2 text-sm text-[#F2C36E] font-medium tabular-nums">
                    {ticket.rating}/5
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Notes thread & history timeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            {/* Notes thread */}
            <div className="lg:col-span-7 space-y-3">
              <h3 className="font-display text-xl font-bold text-[#F4EEDF]">Notes thread</h3>
              <form onSubmit={handleAddNote} className="space-y-2">
                <textarea
                  rows={2}
                  maxLength={LIMITS.commentText}
                  disabled={!canWrite}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder={canWrite ? 'Add a service note for the team…' : 'View-only access'}
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/60 text-sm resize-y disabled:opacity-60"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={saving || !canWrite || !noteDraft.trim()}
                    className="min-h-[44px] px-4 py-2 rounded-[10px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#f6cf88] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Send className="w-4 h-4" />
                    <span>Add note</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {comments.length === 0 ? (
                  <p className="text-xs text-[#B9C1DC] py-3">No notes posted yet.</p>
                ) : (
                  comments.map((note) => (
                    <div
                      key={note.id}
                      className="p-3.5 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.18)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B9C1DC] mb-1">
                        <span className="font-medium text-[#F2C36E]">{note.authorName}</span>
                        <span className="tabular-nums">{formatDateTimeIN(note.createdAt)}</span>
                      </div>
                      <p className="text-sm text-[#F4EEDF] whitespace-pre-wrap leading-relaxed">
                        {note.text}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* History timeline */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#F2C36E]" aria-hidden="true" />
                <h3 className="font-display text-xl font-bold text-[#F4EEDF]">History</h3>
              </div>
              <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {history.length === 0 ? (
                  <p className="text-xs text-[#B9C1DC] py-2">No history entries yet.</p>
                ) : (
                  history.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-[10px] bg-[#000B3F]/70 border border-[rgba(242,195,110,0.15)] text-xs"
                    >
                      <div className="font-medium text-[#F4EEDF]">{item.action}</div>
                      {item.detail && (
                        <div className="text-[#B9C1DC] mt-0.5">{item.detail}</div>
                      )}
                      <div className="text-[#B9C1DC]/80 mt-1 tabular-nums">
                        {item.authorName} · {formatDateTimeIN(item.createdAt)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
