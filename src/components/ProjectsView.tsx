import React, { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  PROJECT_STAGES,
  Project,
  formatCapacityLabel,
  formatINR,
} from '../types';
import { EmptyState } from './EmptyState';

interface ProjectsViewProps {
  projects: Project[];
  canWrite: boolean;
  onNewProject: () => void;
  onOpenProject: (projectId: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  canWrite,
  onNewProject,
  onOpenProject,
}) => {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => {
      const hay = `${p.projectCode} ${p.customerName} ${p.siteAddress} ${p.phone} ${p.liftType}`.toLowerCase();
      return hay.includes(q);
    });
  }, [projects, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4EEDF]">
            Installation projects
          </h1>
          <p className="text-sm text-[#B9C1DC] mt-1 tabular-nums">
            Showing {filtered.length} of {projects.length} project{projects.length === 1 ? '' : 's'}
          </p>
        </div>
        <button
          type="button"
          onClick={onNewProject}
          className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#F2C36E] text-[#000B3F] font-semibold text-sm hover:bg-[#f6cf88] transition-colors inline-flex items-center gap-2 cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New project</span>
        </button>
      </div>

      {/* Search */}
      <div className="p-4 rounded-[14px] bg-[#001670] border border-[rgba(242,195,110,0.25)]">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#B9C1DC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project code, customer, site, or phone"
            aria-label="Search projects"
            className="w-full min-h-[44px] pl-10 pr-3.5 py-2 rounded-[10px] bg-[#000B3F] border border-[rgba(242,195,110,0.25)] text-[#F4EEDF] placeholder:text-[#B9C1DC]/70 text-sm"
          />
        </div>
      </div>

      {/* List */}
      {projects.length === 0 ? (
        <EmptyState
          title="No installation projects yet"
          description="Create a project to track all 12 installation stages, payment milestones, site updates, and linked service tickets."
          actionLabel={canWrite ? 'New project' : undefined}
          onAction={canWrite ? onNewProject : undefined}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No projects match your search"
          description="Try searching by project code (e.g. PE-2026), customer name, site locality, or phone number."
          actionLabel="Clear search"
          onAction={() => setSearch('')}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((project) => {
            const stageName =
              PROJECT_STAGES[project.currentStageIndex] ?? PROJECT_STAGES[0];
            const received = project.payments
              .filter((m) => m.status === 'Paid')
              .reduce((sum, m) => sum + m.amount, 0);

            return (
              <button
                key={project.id}
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="w-full text-left rounded-[16px] bg-[#001670] hover:bg-[#001A80] border border-[rgba(242,195,110,0.25)] hover:border-[rgba(242,195,110,0.45)] p-5 transition-colors cursor-pointer flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F2C36E] tabular-nums">
                      {project.projectCode}
                    </span>
                    <span className="text-[#B9C1DC] tabular-nums">
                      {formatINR(project.orderValue)} incl. GST
                    </span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-[#F4EEDF] mt-1">
                    {project.customerName}
                  </h2>
                  <div className="text-xs text-[#B9C1DC] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{project.liftType}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {project.stops} stops (G+{project.stops - 1})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatCapacityLabel(project.capacity)}</span>
                  </div>
                  {project.siteAddress && (
                    <p className="text-xs text-[#B9C1DC]/90 mt-1.5 truncate">
                      {project.siteAddress}
                    </p>
                  )}
                </div>

                <div className="space-y-2 pt-3 border-t border-[rgba(242,195,110,0.14)]">
                  <div className="flex items-baseline justify-between gap-3 text-xs">
                    <span className="text-[#F4EEDF] font-medium truncate">
                      Stage {project.currentStageIndex + 1}: {stageName}
                    </span>
                    <span className="text-[#F2C36E] font-semibold tabular-nums shrink-0">
                      {project.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#000B3F] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        project.progressPercent === 100 ? 'bg-[#6FD9A0]' : 'bg-[#F2C36E]'
                      }`}
                      style={{ width: `${Math.max(4, project.progressPercent)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#B9C1DC] tabular-nums">
                    <span>Received {formatINR(received)}</span>
                    <span>PM: {project.projectManager || 'Unassigned'}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
