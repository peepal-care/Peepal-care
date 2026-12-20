import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { X, Users } from 'lucide-react';
import { db, handleFirestoreError, OperationType, BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';
import { UserProfile, UserRole } from '../types';

interface TeamModalProps {
  open: boolean;
  onClose: () => void;
  currentUid: string;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Owner / Admin',
  member: 'Team member',
  viewer: 'Viewer (read-only staff)',
  customer: 'Customer (self-service)',
};

export const TeamModal: React.FC<TeamModalProps> = ({ open, onClose, currentUid }) => {
  const [members, setMembers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError('');
    const q = query(collection(db, 'users'), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: UserProfile[] = snap.docs.map((d) => d.data() as UserProfile);
        list.sort((a, b) => a.displayName.localeCompare(b.displayName));
        setMembers(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError("Couldn't load the team list right now.");
        handleFirestoreError(err, OperationType.LIST, 'users');
      }
    );
    return unsubscribe;
  }, [open]);

  if (!open) return null;

  const handleRoleChange = async (member: UserProfile, nextRole: UserRole) => {
    if (member.role === nextRole) return;
    setSavingUid(member.uid);
    setError('');
    try {
      await updateDoc(doc(db, 'users', member.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setError("Couldn't update that member's role. Check your connection and try again.");
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${member.uid}`);
      } catch {
        // already logged
      }
    } finally {
      setSavingUid(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#00051F]/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.3)] overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-[rgba(242,195,110,0.2)]">
          <div className="flex items-center gap-3 min-w-0">
            <Users className="w-5 h-5 text-[#F2C36E] shrink-0" />
            <div className="min-w-0">
              <h2 id="team-modal-title" className="font-display text-2xl font-bold text-[#F4EEDF] truncate">
                Team & access roles
              </h2>
              <p className="text-xs text-[#B9C1DC]">
                Control who can create/update records or edit shaft calculator settings.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team settings"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[#B9C1DC] hover:text-[#F4EEDF] hover:bg-[#001A80] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-[10px] bg-[#FF7A6B]/12 border border-[#FF7A6B]/40 text-[#FF7A6B] text-sm"
            >
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-10 text-center text-sm text-[#B9C1DC]">Loading team members…</div>
          ) : members.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#B9C1DC]">
              No team members have signed in yet.
            </div>
          ) : (
            <div className="divide-y divide-[rgba(242,195,110,0.16)] border border-[rgba(242,195,110,0.2)] rounded-[12px] overflow-hidden bg-[#001A80]">
              {members.map((member) => {
                const isOwnerEmail =
                  member.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
                const isSelf = member.uid === currentUid;
                return (
                  <div
                    key={member.uid}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F4EEDF] truncate">
                        {member.displayName}
                        {isSelf && <span className="text-[#F2C36E] ml-2 text-xs">(You)</span>}
                      </div>
                      <div className="text-xs text-[#B9C1DC] truncate">{member.email}</div>
                    </div>
                    <div className="shrink-0">
                      {isOwnerEmail ? (
                        <span className="text-xs font-medium text-[#F2C36E]">
                          Primary Owner / Admin
                        </span>
                      ) : (
                        <select
                          aria-label={`Role for ${member.displayName}`}
                          value={member.role}
                          disabled={savingUid === member.uid}
                          onChange={(e) => handleRoleChange(member, e.target.value as UserRole)}
                          className="min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.3)] text-[#F4EEDF] text-sm cursor-pointer disabled:opacity-50"
                        >
                          {(['admin', 'member', 'viewer', 'customer'] as UserRole[]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="text-xs text-[#B9C1DC] leading-relaxed">
            New accounts start as Customer (self-service) so they can raise and track their own lift requests right away. Promote Peepal staff to Team member or Owner / Admin here.
          </p>
        </div>
      </div>
    </div>
  );
};
