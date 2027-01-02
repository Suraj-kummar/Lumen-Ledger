import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock,
  Copy,
  Flame,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';
import {
  STATUS,
  STATUS_META,
  ZERO_ADDRESS,
  formatRelativeTime,
  shortAddress,
  shortCid,
} from '../lib/constants.js';

export default function ComplaintCard({
  complaint,
  nowSec,
  onSelect,
  onEscalate,
  busyId,
}) {
  const [copied, setCopied] = useState(false);
  const meta = STATUS_META[complaint.status] || STATUS_META[0];
  const isOpen = complaint.status === STATUS.OPEN;
  const overdue = isOpen && nowSec >= complaint.escalationDeadline;

  const totalWindow = Math.max(complaint.escalationDeadline - complaint.timestamp, 1);
  const elapsed = Math.min(Math.max(nowSec - complaint.timestamp, 0), totalWindow);
  const pct = Math.round((elapsed / totalWindow) * 100);

  const handleCopy = (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(complaint.cid);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleEscalate = (e) => {
    e.stopPropagation();
    onEscalate(complaint.id);
  };

  return (
    <article
      onClick={() => onSelect(complaint)}
      className={`group relative flex cursor-pointer flex-col rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-0.5 ${
        overdue
          ? 'border-rose-500/40 bg-gradient-to-b from-rose-950/25 to-[#0E1118] hover:border-rose-400/60'
          : 'border-white/[0.07] bg-[#0D1017]/90 hover:border-amber-400/35 hover:bg-[#11151F]'
      }`}
    >
      {/* Top row */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold text-zinc-400">
            #{String(complaint.id).padStart(3, '0')}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
            {meta.label}
          </span>
          {complaint.wasEscalated && complaint.status !== STATUS.ESCALATED && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-300">
              <Flame className="h-2.5 w-2.5" />
              SLA Breached
            </span>
          )}
        </div>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-600 transition-colors group-hover:text-amber-400" />
      </div>

      {/* Category & Department */}
      <div className="mb-2">
        <h3 className="text-[15px] font-semibold leading-snug text-zinc-100">
          {complaint.title || `${complaint.department} — ${complaint.category}`}
        </h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="rounded-md bg-white/[0.05] px-2 py-0.5 font-medium text-zinc-300">
            {complaint.department}
          </span>
          <span className="rounded-md bg-white/[0.03] px-2 py-0.5 text-zinc-400">
            {complaint.category}
          </span>
        </div>
      </div>

      {/* IPFS CID row */}
      <div className="mt-3 flex items-center justify-between rounded-lg border border-white/[0.05] bg-black/30 px-2.5 py-1.5">
        <span className="truncate font-mono text-[11px] text-zinc-400">
          ipfs://{shortCid(complaint.cid)}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          title="Copy IPFS CID"
          className="ml-2 rounded p-1 text-zinc-500 transition-colors hover:bg-white/10 hover:text-zinc-200"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* SLA progress bar for OPEN complaints */}
      {isOpen && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className={`inline-flex items-center gap-1 font-medium ${overdue ? 'text-rose-300' : 'text-amber-300/90'}`}>
              {overdue ? (
                <>
                  <ShieldAlert className="h-3.5 w-3.5" />
                  SLA Expired — Escalatable
                </>
              ) : (
                <>
                  <Clock className="h-3.5 w-3.5" />
                  7-Day SLA Window
                </>
              )}
            </span>
            <span className={`font-mono ${overdue ? 'text-rose-300' : 'text-zinc-400'}`}>
              {formatRelativeTime(complaint.escalationDeadline, nowSec)}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                overdue ? 'bg-rose-500' : pct > 75 ? 'bg-amber-400' : 'bg-amber-400/75'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] text-zinc-400">
        <div className="flex items-center gap-1.5 font-mono">
          {complaint.assignedOfficial && complaint.assignedOfficial !== ZERO_ADDRESS ? (
            <>
              <UserCheck className="h-3.5 w-3.5 text-sky-400" />
              <span className="text-zinc-300">{shortAddress(complaint.assignedOfficial)}</span>
            </>
          ) : (
            <span className="text-zinc-500">By {shortAddress(complaint.complainant)}</span>
          )}
        </div>

        {overdue ? (
          <button
            type="button"
            disabled={busyId === complaint.id}
            onClick={handleEscalate}
            className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm shadow-rose-950 transition-colors hover:bg-rose-400 disabled:opacity-50"
          >
            <AlertTriangle className="h-3 w-3" />
            {busyId === complaint.id ? 'Escalating…' : 'Escalate Now'}
          </button>
        ) : (
          <span className="font-mono text-[10px] text-zinc-500">
            {new Date(complaint.timestamp * 1000).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })}
          </span>
        )}
      </div>
    </article>
  );
}
