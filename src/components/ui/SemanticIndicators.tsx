import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { ActivityCategory, SyncStatus, TaskStatus } from '../../types/database';
import type { DeadlineUrgency } from '../../utils/utRules';

export function getCategoryColorClass(category: ActivityCategory): string {
  switch (category) {
    case 'Tugas Wajib':
    case 'Praktikum':
      return 'text-rose-400';
    case 'TMK':
      return 'text-amber-400';
    case 'Diskusi':
      return 'text-sky-400';
    case 'UAS':
      return 'text-violet-400';
    default:
      return 'text-zinc-400';
  }
}

export function getCategoryBarClass(category: ActivityCategory): string {
  switch (category) {
    case 'Tugas Wajib':
    case 'Praktikum':
      return 'bg-rose-500';
    case 'TMK':
      return 'bg-amber-500';
    case 'Diskusi':
      return 'bg-sky-500';
    case 'UAS':
      return 'bg-violet-500';
    default:
      return 'bg-zinc-500';
  }
}

export function getStatusTextClass(status: TaskStatus): string {
  switch (status) {
    case 'Selesai':
      return 'text-emerald-400';
    case 'Draft':
      return 'text-amber-300';
    default:
      return 'text-zinc-400';
  }
}

export function getGradeTextClass(grade: string): string {
  if (grade === 'A' || grade === 'A-') return 'text-emerald-400';
  if (grade === 'B+' || grade === 'B' || grade === 'B-') return 'text-sky-400';
  if (grade === 'C+' || grade === 'C') return 'text-amber-400';
  return 'text-rose-400';
}

export function UrgencyBadge({ urgency }: { urgency: DeadlineUrgency }) {
  if (urgency.tone === 'done') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        SELESAI
      </span>
    );
  }
  if (urgency.tone === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30 whitespace-nowrap">
        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
        {urgency.label}
      </span>
    );
  }
  if (urgency.tone === 'today') {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 whitespace-nowrap">
        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
        {urgency.label}
      </span>
    );
  }
  if (urgency.tone === 'soon') {
    return (
      <span className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30 whitespace-nowrap">
        {urgency.label}
      </span>
    );
  }
  return (
    <span className="font-mono text-xs text-zinc-400 tabular-nums whitespace-nowrap">
      {urgency.label}
    </span>
  );
}

export function SyncStatusLabel({ status }: { status: SyncStatus }) {
  switch (status) {
    case 'synced':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Synced
        </span>
      );
    case 'needs_update':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
          <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Needs Update
        </span>
      );
    case 'failed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Failed
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Not Synced
        </span>
      );
  }
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Memuat data semester">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-xl bg-zinc-900/60 border border-white/10 p-4"
          >
            <div className="h-3 w-20 bg-zinc-800 rounded mb-3" />
            <div className="h-7 w-14 bg-zinc-800 rounded" />
          </div>
        ))}
      </div>
      <div className="h-52 rounded-xl bg-zinc-900/60 border border-white/10 p-6 space-y-4">
        <div className="h-4 w-44 bg-zinc-800 rounded" />
        <div className="h-10 w-full bg-zinc-800/70 rounded" />
        <div className="h-10 w-full bg-zinc-800/70 rounded" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="h-44 rounded-xl bg-zinc-900/60 border border-white/10" />
        <div className="h-44 rounded-xl bg-zinc-900/60 border border-white/10" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-xl bg-zinc-900/60 border border-white/10 overflow-hidden animate-pulse" aria-busy="true">
      <div className="h-11 bg-zinc-900 border-b border-white/10" />
      <div className="divide-y divide-white/5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-14 px-4 flex items-center gap-4">
            <div className="h-3.5 w-24 bg-zinc-800 rounded" />
            <div className="h-3.5 flex-1 bg-zinc-800 rounded" />
            <div className="h-3.5 w-20 bg-zinc-800 rounded" />
            <div className="h-3.5 w-28 bg-zinc-800 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
