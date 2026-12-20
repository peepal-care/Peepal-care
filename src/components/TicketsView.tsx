import React, { useMemo, useState } from 'react';
import { Download, Plus, Search } from 'lucide-react';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  Ticket,
  computeTicketSla,
  csvCell,
  formatDateTimeIN,
  isOpenStatus,
  priorityToneClasses,
  statusToneClasses,
} from '../types';
import { EmptyState } from './EmptyState';

interface TicketsViewProps {
  tickets: Ticket[];
  nowMs: number;
  canWrite: boolean;
  onRaiseTicket: () => void;
  onOpenTicket: (ticketId: string) => void;
}

export const TicketsView: React.FC<TicketsViewProps> = ({
  tickets,
  nowMs,
  canWrite,
  onRaiseTicket,
  onOpenTicket,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('All open');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter === 'All open' && !isOpenStatus(t.status)) return false;
      if (statusFilter !== 'All open' && statusFilter !== 'All' && t.status !== statusFilter) {
        return false;
      }
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (q) {
        const hay = `${t.ticketNo} ${t.customerName} ${t.phone} ${t.siteAddress} ${t.technician} ${t.projectCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, search, statusFilter, priorityFilter, categoryFilter]);

  const handleExportCsv = () => {
    const headers = [
      'Ticket No',
      'Source',
      'Customer',
      'Phone',
      'Linked Project',
      'Site Address',
      'Category',
      'Priority',
      'Status',
      'Floor Level',
      'Lift Status',
      'Error Code',
      'Symptoms',
      'SLA Hours',
      'Technician',
      'Preferred Date',
      'Preferred Slot',
      'Rating',
      'Created By',
      'Created Time',
      'Description',
    ];
    const rows = tickets.map((t) =>
      [
        t.ticketNo,
        t.source || 'Staff desk',
        t.customerName,
        t.phone,
        t.projectCode,
        t.siteAddress,
        t.category,
        t.priority,
        t.status,
        t.floorLevel || '',
        t.liftUsable || '',
        t.errorCode || '',
        (t.symptoms || []).join('; '),
        t.slaHours,
        t.technician || 'Unassigned',
        t.preferredDate,
        t.preferredTimeSlot,
        t.rating > 0 ? t.rating : '',
        t.createdByName,
        formatDateTimeIN(t.createdAt),
        t.description,
      ]
        .map(csvCell)
        .join(',')
    );
    const csv = [headers.map(csvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `peepal-tickets-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4EEDF]">
            Service tickets
          </h1>
          <p className="text-sm text-[#B9C1DC] mt-1 tabular-nums">
            Showing {filtered.length} of {tickets.length} ticket{tickets.length === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={tickets.length === 0}
            className="min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#001A80] text-[#F4EEDF] border border-[rgba(242,195,110,0.3)] hover:border-[#F2C36E] text-sm font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
          >
            <Download className="w-4 h-4 text-[#F2C36E]" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onRaiseTicket}
            className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Raise a ticket</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 p-4 rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)]">
        <div className="lg:col-span-5 relative">
          <Search
            className="w-4 h-4 text-[#B9C1DC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket no., customer, phone, site, technician"
            aria-label="Search tickets"
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/70 text-sm"
          />
        </div>
        <div className="lg:col-span-2">
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm cursor-pointer"
          >
            <option value="All open">All open</option>
            <option value="All">All statuses</option>
            {TICKET_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm cursor-pointer"
          >
            <option value="All">All priorities</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-3">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full min-h-[44px] px-3 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] text-sm cursor-pointer"
          >
            <option value="All">All categories</option>
            {TICKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* List */}
      {tickets.length === 0 ? (
        <EmptyState
          title="No service tickets yet"
          description="When customers call about breakdowns, routine servicing, doors, or billing, log the ticket here so the whole team sees it live."
          actionLabel={canWrite ? 'Raise a ticket' : undefined}
          onAction={canWrite ? onRaiseTicket : undefined}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No tickets match these filters"
          description="Try clearing the search term or switching the status filter to All statuses."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch('');
            setStatusFilter('All');
            setPriorityFilter('All');
            setCategoryFilter('All');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((ticket) => {
            const pTone = priorityToneClasses(ticket.priority);
            const sTone = statusToneClasses(ticket.status);
            const open = isOpenStatus(ticket.status);
            const sla = open ? computeTicketSla(ticket, nowMs) : null;

            return (
              <button
                key={ticket.id}
                type="button"
                onClick={() => onOpenTicket(ticket.id)}
                className="w-full text-left rounded-[14px] bg-[#001670] hover:bg-[#001A80] border border-[rgba(242,195,110,0.25)] hover:border-[rgba(242,195,110,0.45)] p-4 sm:p-5 transition-colors cursor-pointer"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="text-sm font-semibold text-[#F2C36E] tabular-nums">
                        {ticket.ticketNo}
                      </span>
                      <span className="text-base font-medium text-[#F4EEDF]">
                        {ticket.customerName}
                      </span>
                      {ticket.projectCode && (
                        <span className="text-xs text-[#B9C1DC] tabular-nums">
                          · {ticket.projectCode}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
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
                      <span className="text-[#B9C1DC]">{ticket.category}</span>
                      {ticket.source === 'Customer portal' && (
                        <span className="text-[#F2C36E]">· Customer portal</span>
                      )}
                      {ticket.floorLevel && (
                        <span className="text-[#B9C1DC]">· {ticket.floorLevel}</span>
                      )}
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0">
                    {sla ? (
                      <div
                        className={`text-sm font-semibold tabular-nums ${
                          sla.isPast ? 'text-[#FF7A6B]' : 'text-[#8DB4FF]'
                        }`}
                      >
                        {sla.label}
                      </div>
                    ) : (
                      <div className="text-sm font-medium text-[#6FD9A0]">
                        {ticket.status}
                        {ticket.rating > 0 ? ` · ${ticket.rating} ★` : ''}
                      </div>
                    )}
                    <div className="text-xs text-[#B9C1DC] mt-0.5 tabular-nums">
                      {formatDateTimeIN(ticket.createdAt)}
                    </div>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-[rgba(242,195,110,0.14)] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#B9C1DC]">
                  <span>
                    Technician:{' '}
                    <span className="text-[#F4EEDF]">
                      {ticket.technician || 'Unassigned'}
                    </span>
                  </span>
                  {ticket.siteAddress && (
                    <span className="truncate max-w-full sm:max-w-[380px]">
                      Site: <span className="text-[#F4EEDF]">{ticket.siteAddress}</span>
                    </span>
                  )}
                  <span>
                    Logged by: <span className="text-[#F4EEDF]">{ticket.createdByName}</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
