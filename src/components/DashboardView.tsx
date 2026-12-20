import React, { useMemo } from 'react';
import { Plus, Star, AlertTriangle, Clock, FolderKanban, Wrench } from 'lucide-react';
import {
  PROJECT_STAGES,
  PRIORITY_RANK,
  Project,
  Ticket,
  computeTicketSla,
  formatDateIN,
  isOpenStatus,
  priorityToneClasses,
  statusToneClasses,
} from '../types';
import { EmptyState } from './EmptyState';

interface DashboardViewProps {
  tickets: Ticket[];
  projects: Project[];
  nowMs: number;
  canWrite: boolean;
  onRaiseTicket: () => void;
  onNewProject: () => void;
  onOpenTicket: (ticketId: string) => void;
  onViewAllTickets: () => void;
  onViewAllProjects: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  tickets,
  projects,
  nowMs,
  canWrite,
  onRaiseTicket,
  onNewProject,
  onOpenTicket,
  onViewAllTickets,
  onViewAllProjects,
}) => {
  const stats = useMemo(() => {
    const openTickets = tickets.filter((t) => isOpenStatus(t.status));
    const urgentOpen = openTickets.filter(
      (t) => t.priority === 'Emergency' || t.priority === 'High'
    );
    const pastSla = openTickets.filter((t) => computeTicketSla(t, nowMs).isPast);
    const activeProjects = projects.filter((p) => p.progressPercent < 100);
    const rated = tickets.filter((t) => t.rating >= 1 && t.rating <= 5);
    const avgRating =
      rated.length > 0
        ? rated.reduce((sum, t) => sum + t.rating, 0) / rated.length
        : null;

    return {
      openCount: openTickets.length,
      urgentOpenCount: urgentOpen.length,
      pastSlaCount: pastSla.length,
      activeProjectsCount: activeProjects.length,
      avgRating,
      ratedCount: rated.length,
    };
  }, [tickets, projects, nowMs]);

  const attentionTickets = useMemo(() => {
    return tickets
      .filter((t) => isOpenStatus(t.status))
      .map((t) => ({ ticket: t, sla: computeTicketSla(t, nowMs) }))
      .sort((a, b) => {
        if (a.sla.isPast !== b.sla.isPast) return a.sla.isPast ? -1 : 1;
        const pDiff = PRIORITY_RANK[a.ticket.priority] - PRIORITY_RANK[b.ticket.priority];
        if (pDiff !== 0) return pDiff;
        const aTime = a.ticket.createdAt?.toMillis?.() ?? 0;
        const bTime = b.ticket.createdAt?.toMillis?.() ?? 0;
        return aTime - bTime;
      })
      .slice(0, 6);
  }, [tickets, nowMs]);

  const stageCounts = useMemo(() => {
    const counts = PROJECT_STAGES.map((name, index) => ({ index, name, count: 0 }));
    for (const project of projects) {
      const idx = Math.max(0, Math.min(PROJECT_STAGES.length - 1, project.currentStageIndex));
      counts[idx].count += 1;
    }
    return counts;
  }, [projects]);

  const maxStageCount = Math.max(1, ...stageCounts.map((s) => s.count));

  const todayFormatted = new Date(nowMs).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="space-y-8">
      {/* Top heading row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-[#B9C1DC]">{todayFormatted}</p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4EEDF] mt-1">
            Operations overview
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRaiseTicket}
            className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Raise a ticket</span>
          </button>
          <button
            type="button"
            onClick={onNewProject}
            className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#001A80] text-[#F4EEDF] font-medium text-sm border border-[rgba(242,195,110,0.35)] hover:border-[#F2C36E] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            <FolderKanban className="w-4 h-4 text-[#F2C36E]" />
            <span>New project</span>
          </button>
        </div>
      </div>

      {/* 5 KPI tiles */}
      <section aria-label="Key metrics" className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[#B9C1DC] mb-2">
            <span>Open tickets</span>
            <Wrench className="w-4 h-4 text-[#8DB4FF]" aria-hidden="true" />
          </div>
          <div className="text-3xl font-semibold text-[#F4EEDF] tabular-nums">{stats.openCount}</div>
          <div className="text-xs text-[#B9C1DC] mt-1">
            {tickets.length} total logged
          </div>
        </div>

        <div className="rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[#B9C1DC] mb-2">
            <span>Emergency / high</span>
            <AlertTriangle className="w-4 h-4 text-[#FFC266]" aria-hidden="true" />
          </div>
          <div
            className={`text-3xl font-semibold tabular-nums ${
              stats.urgentOpenCount > 0 ? 'text-[#FFC266]' : 'text-[#F4EEDF]'
            }`}
          >
            {stats.urgentOpenCount}
          </div>
          <div className="text-xs text-[#B9C1DC] mt-1">Open urgent calls</div>
        </div>

        <div className="rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[#B9C1DC] mb-2">
            <span>Past SLA</span>
            <Clock className="w-4 h-4 text-[#FF7A6B]" aria-hidden="true" />
          </div>
          <div
            className={`text-3xl font-semibold tabular-nums ${
              stats.pastSlaCount > 0 ? 'text-[#FF7A6B]' : 'text-[#6FD9A0]'
            }`}
          >
            {stats.pastSlaCount}
          </div>
          <div className="text-xs text-[#B9C1DC] mt-1">
            {stats.pastSlaCount > 0 ? 'Needs immediate action' : 'All within SLA'}
          </div>
        </div>

        <div className="rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[#B9C1DC] mb-2">
            <span>Active projects</span>
            <FolderKanban className="w-4 h-4 text-[#F2C36E]" aria-hidden="true" />
          </div>
          <div className="text-3xl font-semibold text-[#F4EEDF] tabular-nums">
            {stats.activeProjectsCount}
          </div>
          <div className="text-xs text-[#B9C1DC] mt-1">
            {projects.length} total projects
          </div>
        </div>

        <div className="col-span-2 md:col-span-1 rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[#B9C1DC] mb-2">
            <span>Avg. service rating</span>
            <Star className="w-4 h-4 text-[#F2C36E]" aria-hidden="true" />
          </div>
          <div className="text-3xl font-semibold text-[#F2C36E] tabular-nums">
            {stats.avgRating !== null ? `${stats.avgRating.toFixed(1)} ★` : '—'}
          </div>
          <div className="text-xs text-[#B9C1DC] mt-1">
            {stats.ratedCount > 0
              ? `From ${stats.ratedCount} rated ticket${stats.ratedCount === 1 ? '' : 's'}`
              : 'No ratings yet'}
          </div>
        </div>
      </section>

      {/* Main two-column dashboard grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Tickets needing attention */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#F4EEDF]">
              Tickets needing attention
            </h2>
            {tickets.length > 0 && (
              <button
                type="button"
                onClick={onViewAllTickets}
                className="text-sm text-[#F2C36E] hover:underline min-h-[44px] px-2 cursor-pointer whitespace-nowrap"
              >
                View all tickets
              </button>
            )}
          </div>

          {attentionTickets.length === 0 ? (
            <EmptyState
              title="No open tickets right now"
              description={
                tickets.length === 0
                  ? 'Log your first customer service ticket to start tracking SLA countdowns and technician updates.'
                  : 'Every logged ticket is currently resolved or closed.'
              }
              actionLabel={canWrite ? 'Raise a ticket' : undefined}
              onAction={canWrite ? onRaiseTicket : undefined}
            />
          ) : (
            <div className="space-y-3">
              {attentionTickets.map(({ ticket, sla }) => {
                const pTone = priorityToneClasses(ticket.priority);
                const sTone = statusToneClasses(ticket.status);
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => onOpenTicket(ticket.id)}
                    className="w-full text-left rounded-[14px] bg-[#001670] hover:bg-[#001A80] border border-[rgba(242,195,110,0.25)] hover:border-[rgba(242,195,110,0.45)] p-4 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#B9C1DC]">
                          <span className="font-medium text-[#F2C36E] tabular-nums">
                            {ticket.ticketNo}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{ticket.category}</span>
                        </div>
                        <div className="text-base font-medium text-[#F4EEDF] mt-1">
                          {ticket.customerName}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold tabular-nums whitespace-nowrap ${
                          sla.isPast ? 'text-[#FF7A6B]' : 'text-[#8DB4FF]'
                        }`}
                      >
                        {sla.label}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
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
                      <span className="text-[#B9C1DC]">
                        {ticket.technician || 'Unassigned'}
                      </span>
                      {ticket.siteAddress && (
                        <>
                          <span className="text-[#B9C1DC]" aria-hidden="true">·</span>
                          <span className="text-[#B9C1DC] truncate max-w-[200px]">
                            {ticket.siteAddress}
                          </span>
                        </>
                      )}
                      <span className="text-[#B9C1DC]" aria-hidden="true">·</span>
                      <span className="text-[#B9C1DC] tabular-nums">
                        {formatDateIN(ticket.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Projects by stage */}
        <section className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl sm:text-[26px] font-bold text-[#F4EEDF]">
              Projects by stage
            </h2>
            {projects.length > 0 && (
              <button
                type="button"
                onClick={onViewAllProjects}
                className="text-sm text-[#F2C36E] hover:underline min-h-[44px] px-2 cursor-pointer whitespace-nowrap"
              >
                View all
              </button>
            )}
          </div>

          <div className="rounded-[16px] bg-[#001670] border border-[rgba(242,195,110,0.25)] p-5">
            {projects.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-[#B9C1DC]">
                  No installation projects logged yet. Once added, counts appear across all 12 stages.
                </p>
                {canWrite && (
                  <button
                    type="button"
                    onClick={onNewProject}
                    className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#001A80] text-[#F2C36E] border border-[rgba(242,195,110,0.35)] hover:border-[#F2C36E] text-sm font-medium cursor-pointer"
                  >
                    New project
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {stageCounts.map((stage) => {
                  const pct = stage.count === 0 ? 0 : Math.max(8, (stage.count / maxStageCount) * 100);
                  return (
                    <div key={stage.index} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <span className="text-[#F4EEDF] truncate">
                          <span className="text-[#B9C1DC] tabular-nums mr-1.5">
                            {String(stage.index + 1).padStart(2, '0')}
                          </span>
                          {stage.name}
                        </span>
                        <span
                          className={`tabular-nums font-medium shrink-0 ${
                            stage.count > 0 ? 'text-[#F2C36E]' : 'text-[#B9C1DC]'
                          }`}
                        >
                          {stage.count}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#000B3F] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#F2C36E] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
