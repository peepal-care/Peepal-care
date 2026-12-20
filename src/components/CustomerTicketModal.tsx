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
import { AlertTriangle, Check, MessageCircle, Phone, Send, Star, X } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  LIMITS,
  SUPPORT_PHONE_DISPLAY,
  SUPPORT_PHONE_TEL,
  Ticket,
  TicketComment,
  buildEmergencyWhatsAppHref,
  formatDateTimeIN,
  isOpenStatus,
} from '../types';

interface CustomerTicketModalProps {
  ticket: Ticket | null;
  onClose: () => void;
  nowMs: number;
  currentUser: { uid: string; name: string };
}

const THREE_STEPS = ['Received', 'In progress', 'Resolved'] as const;

function getThreeStepIndex(status: Ticket['status']): number {
  if (status === 'Resolved' || status === 'Closed') return 2;
  if (status === 'Open') return 0;
  return 1;
}

export const CustomerTicketModal: React.FC<CustomerTicketModalProps> = ({
  ticket,
  onClose,
  currentUser,
}) => {
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [replyDraft, setReplyDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const ticketId = ticket?.id ?? null;

  useEffect(() => {
    setReplyDraft('');
    setError('');
  }, [ticketId]);

  useEffect(() => {
    if (!ticketId) {
      setComments([]);
      return;
    }
    const q = query(
      collection(db, 'tickets', ticketId, 'comments'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setComments(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TicketComment, 'id'>) }))
        );
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `tickets/${ticketId}/comments`);
      }
    );
    return unsub;
  }, [ticketId]);

  if (!ticket) return null;

  const stepIdx = getThreeStepIndex(ticket.status);
  const open = isOpenStatus(ticket.status);
  const canRate = !open;

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = replyDraft.trim().slice(0, LIMITS.commentText);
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
      setReplyDraft('');
    } catch (err) {
      setError("Couldn't send your message. Please try again.");
      try {
        handleFirestoreError(err, OperationType.CREATE, `tickets/${ticket.id}/comments`);
      } catch {
        // logged
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRate = async (stars: number) => {
    if (!canRate) return;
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
        detail: `Customer rated service ${stars} / 5 stars`,
        authorUid: currentUser.uid,
        authorName: currentUser.name.slice(0, LIMITS.displayName),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      setError("Couldn't save your rating. Please try again.");
      try {
        handleFirestoreError(err, OperationType.UPDATE, `tickets/${ticket.id}`);
      } catch {
        // logged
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
      aria-labelledby="customer-ticket-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.3)] overflow-hidden">
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[rgba(242,195,110,0.2)]">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#F2C36E] tabular-nums">
              {ticket.ticketNo}
            </div>
            <h2
              id="customer-ticket-title"
              className="font-display text-2xl font-bold text-[#F4EEDF] mt-0.5"
            >
              {ticket.category}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[#B9C1DC] hover:text-[#F4EEDF] hover:bg-[#001A80] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-[10px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
            >
              {error}
            </div>
          )}

          {ticket.priority === 'Emergency' && open && (
            <div className="p-3.5 rounded-[12px] bg-[#FF7A6B]/14 border border-[#FF7A6B]/45 space-y-3">
              <div className="flex items-start gap-2.5 text-[#FF7A6B] text-xs leading-relaxed">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Please stay calm and do not force the lift doors open.</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href={SUPPORT_PHONE_TEL}
                  className="min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#FF7A6B] text-[#000B3F] font-semibold text-xs inline-flex items-center justify-center gap-2 hover:bg-[#ff9083] transition-colors"
                >
                  <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="tabular-nums">Call {SUPPORT_PHONE_DISPLAY}</span>
                </a>
                <a
                  href={buildEmergencyWhatsAppHref({
                    ticketNo: ticket.ticketNo,
                    customerName: ticket.customerName,
                    siteAddress: ticket.siteAddress,
                    message: ticket.description,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#6FD9A0] text-[#000B3F] font-semibold text-xs inline-flex items-center justify-center gap-2 hover:bg-[#84e1af] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Emergency WhatsApp</span>
                </a>
              </div>
            </div>
          )}

          {/* Clean 3-step tracker */}
          <div className="grid grid-cols-3 gap-2">
            {THREE_STEPS.map((label, idx) => {
              const done = idx <= stepIdx;
              return (
                <div key={label} className="flex flex-col items-center gap-1.5 text-center">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center border text-xs font-semibold ${
                      done
                        ? stepIdx === 2
                          ? 'bg-[#6FD9A0] border-[#6FD9A0] text-[#000B3F]'
                          : 'bg-[#F2C36E] border-[#F2C36E] text-[#000B3F]'
                        : 'bg-[#000B3F] border-[rgba(242,195,110,0.25)] text-[#B9C1DC]'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5 stroke-[2.6]" /> : idx + 1}
                  </div>
                  <span
                    className={`text-xs ${
                      idx === stepIdx ? 'text-[#F4EEDF] font-medium' : 'text-[#B9C1DC]'
                    }`}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Essential details only */}
          <div className="p-4 rounded-[12px] bg-[#000B3F]/60 border border-[rgba(242,195,110,0.16)] space-y-2 text-sm">
            <div className="text-xs text-[#B9C1DC]">
              Technician:{' '}
              <span className="text-[#F4EEDF] font-medium">
                {ticket.technician || 'Will be assigned shortly'}
              </span>
            </div>
            <div className="text-xs text-[#B9C1DC]">
              Address: <span className="text-[#F4EEDF]">{ticket.siteAddress || '—'}</span>
            </div>
            {ticket.description && (
              <p className="text-sm text-[#F4EEDF] pt-2 border-t border-[rgba(242,195,110,0.12)] whitespace-pre-wrap leading-relaxed">
                {ticket.description}
              </p>
            )}
          </div>

          {/* Rating once resolved */}
          {canRate && (
            <div className="p-4 rounded-[12px] bg-[#001A80] border border-[rgba(242,195,110,0.22)] space-y-2">
              <div className="text-sm font-medium text-[#F4EEDF]">Rate our service</div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = ticket.rating >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      disabled={saving}
                      onClick={() => handleRate(star)}
                      aria-label={`Rate ${star} out of 5 stars`}
                      className="min-w-[44px] min-h-[44px] rounded-[10px] flex items-center justify-center border border-[rgba(242,195,110,0.25)] bg-[#000B3F] hover:border-[#F2C36E] cursor-pointer disabled:opacity-50"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          filled ? 'fill-[#F2C36E] text-[#F2C36E]' : 'text-[#B9C1DC]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium text-[#B9C1DC]">Messages</div>
            {comments.length > 0 && (
              <div className="space-y-2 max-h-[200px] overflow-y-auto pr-1">
                {comments.map((msg) => {
                  const isMine = msg.authorUid === currentUser.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`p-3 rounded-[10px] border text-sm ${
                        isMine
                          ? 'bg-[#001A80] border-[rgba(242,195,110,0.25)]'
                          : 'bg-[#000B3F]/80 border-[rgba(141,180,255,0.28)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#B9C1DC] mb-0.5">
                        <span className="font-medium text-[#F2C36E]">
                          {isMine ? 'You' : `${msg.authorName} · Peepal`}
                        </span>
                        <span className="tabular-nums">{formatDateTimeIN(msg.createdAt)}</span>
                      </div>
                      <p className="text-[#F4EEDF] whitespace-pre-wrap leading-relaxed">
                        {msg.text}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleSendReply} className="flex gap-2">
              <input
                type="text"
                maxLength={LIMITS.commentText}
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                placeholder="Send a short reply…"
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/55 text-sm"
              />
              <button
                type="submit"
                disabled={saving || !replyDraft.trim()}
                aria-label="Send reply"
                className="min-w-[44px] min-h-[44px] px-4 rounded-[10px] bg-[#F2C36E] text-[#000B3F] flex items-center justify-center hover:bg-[#f6cf88] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
