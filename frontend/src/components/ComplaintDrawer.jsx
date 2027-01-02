import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  FileText,
  Flame,
  Paperclip,
  Play,
  ShieldAlert,
  UserCheck,
  X,
} from 'lucide-react';
import {
  STATUS,
  STATUS_META,
  ZERO_ADDRESS,
  formatRelativeTime,
  formatTimestamp,
  generateDemoCid,
  ipfsUrl,
  shortAddress,
} from '../lib/constants.js';

export default function ComplaintDrawer({
  complaint,
  history,
  evidence,
  nowSec,
  userAddress,
  isAdmin,
  isOfficial,
  officials,
  isDemo,
  busy,
  onClose,
  onStartReview,
  onResolve,
  onEscalate,
  onAssign,
  onAddEvidence,
}) {
  const [reviewNote, setReviewNote] = useState('');
  const [resolutionCid, setResolutionCid] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [selectedOfficial, setSelectedOfficial] = useState(
    complaint?.assignedOfficial && complaint.assignedOfficial !== ZERO_ADDRESS
      ? complaint.assignedOfficial
      : officials[0] || ''
  );
  const [evidenceCid, setEvidenceCid] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  if (!complaint) return null;

  const meta = STATUS_META[complaint.status] || STATUS_META[0];
  const isOpen = complaint.status === STATUS.OPEN;
  const isInProgress = complaint.status === STATUS.IN_PROGRESS;
  const isEscalated = complaint.status === STATUS.ESCALATED;
  const isResolved = complaint.status === STATUS.RESOLVED;
  const overdue = isOpen && nowSec >= complaint.escalationDeadline;

  const isComplainant =
    userAddress && complaint.complainant.toLowerCase() === userAddress.toLowerCase();
  const isAssigned =
    userAddress &&
    complaint.assignedOfficial !== ZERO_ADDRESS &&
    complaint.assignedOfficial.toLowerCase() === userAddress.toLowerCase();

  const canResolve = (isInProgress || isEscalated) && (isAdmin || isAssigned);
  const canAttachEvidence = !isResolved && (isComplainant || isAdmin || isAssigned);

  const copyText = (key, value) => {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1400);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-white/[0.08] bg-[#0B0E14] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/[0.07] px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-zinc-400">
                ID #{String(complaint.id).padStart(3, '0')}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                {meta.label}
              </span>
              {complaint.wasEscalated && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-300">
                  <Flame className="h-3 w-3" />
                  SLA Breached
                </span>
              )}
            </div>
            <h2 className="mt-2 text-lg font-semibold leading-snug text-zinc-50">
              {complaint.title || `${complaint.department} — ${complaint.category}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Core metadata */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-xs">
            <div>
              <p className="text-zinc-500">Department</p>
              <p className="mt-0.5 font-medium text-zinc-100">{complaint.department}</p>
            </div>
            <div>
              <p className="text-zinc-500">Category</p>
              <p className="mt-0.5 font-medium text-zinc-100">{complaint.category}</p>
            </div>
            <div>
              <p className="text-zinc-500">Complainant</p>
              <p className="mt-0.5 font-mono text-zinc-200">
                {shortAddress(complaint.complainant)}
                {isComplainant && <span className="ml-1.5 text-[10px] text-amber-400">(You)</span>}
              </p>
            </div>
            <div>
              <p className="text-zinc-500">Assigned Official</p>
              <p className="mt-0.5 font-mono text-zinc-200">
                {shortAddress(complaint.assignedOfficial)}
                {isAssigned && <span className="ml-1.5 text-[10px] text-sky-400">(You)</span>}
              </p>
            </div>
            <div>
              <p className="text-zinc-500">Filed At</p>
              <p className="mt-0.5 text-zinc-300">{formatTimestamp(complaint.timestamp)}</p>
            </div>
            <div>
              <p className="text-zinc-500">SLA Deadline</p>
              <p className={`mt-0.5 font-medium ${overdue ? 'text-rose-300' : 'text-zinc-300'}`}>
                {isOpen
                  ? formatRelativeTime(complaint.escalationDeadline, nowSec)
                  : formatTimestamp(complaint.escalationDeadline)}
              </p>
            </div>
          </div>

          {/* Primary IPFS Proof */}
          <div className="rounded-xl border border-white/[0.07] bg-black/30 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300">
                <FileText className="h-3.5 w-3.5 text-amber-400" />
                Complaint Payload CID (IPFS)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copyText('cid', complaint.cid)}
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/10"
                >
                  {copiedKey === 'cid' ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  Copy
                </button>
                <a
                  href={ipfsUrl(complaint.cid)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-500/10"
                >
                  Gateway
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
            <p className="mt-2 break-all font-mono text-xs text-zinc-400">{complaint.cid}</p>
          </div>

          {/* Resolution Proof */}
          {isResolved && complaint.resolutionCid && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" />
                  Verified Resolution Proof
                </span>
                <button
                  type="button"
                  onClick={() => copyText('resCid', complaint.resolutionCid)}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 px-2 py-1 text-[11px] text-emerald-200 hover:bg-emerald-500/15"
                >
                  {copiedKey === 'resCid' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  Copy CID
                </button>
              </div>
              {complaint.resolutionNote && (
                <p className="mt-2 text-xs leading-relaxed text-emerald-100/90">
                  {complaint.resolutionNote}
                </p>
              )}
              <p className="mt-2 break-all font-mono text-[11px] text-emerald-300/80">
                ipfs://{complaint.resolutionCid}
              </p>
            </div>
          )}

          {/* Action Center */}
          {!isResolved && (
            <section className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                On-Chain Actions
              </h3>

              {/* Public Escalation */}
              {overdue && (
                <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-200">
                        <ShieldAlert className="h-4 w-4 text-rose-400" />
                        Censorship-Resistance Trigger Active
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-rose-200/80">
                        7 days elapsed without action. Officials are locked out from starting a late
                        review. Anyone can permanently escalate this complaint.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onEscalate(complaint.id)}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-rose-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-400 disabled:opacity-50"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Trigger Public Escalation
                  </button>
                </div>
              )}

              {/* Start Review (Admin or Official, OPEN & before deadline) */}
              {isOpen && !overdue && (isAdmin || isOfficial) && (
                <div className="space-y-2 rounded-lg border border-sky-500/20 bg-sky-500/[0.06] p-3">
                  <p className="text-xs font-medium text-sky-200">Start Review (Acknowledge SLA)</p>
                  <input
                    type="text"
                    maxLength={280}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Optional note (e.g., Team assigned for inspection)"
                    className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:border-sky-400/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await onStartReview(complaint.id, reviewNote);
                      setReviewNote('');
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-400 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Move to In Progress
                  </button>
                </div>
              )}

              {/* Assign Official (Admin only) */}
              {isAdmin && (
                <div className="space-y-2 rounded-lg border border-white/[0.07] bg-black/25 p-3">
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                    <UserCheck className="h-3.5 w-3.5 text-amber-400" />
                    Assign Official (Admin)
                  </p>
                  <div className="flex gap-2">
                    <select
                      value={selectedOfficial}
                      onChange={(e) => setSelectedOfficial(e.target.value)}
                      className="flex-1 rounded-lg border border-white/10 bg-[#0D1017] px-2.5 py-2 font-mono text-xs text-zinc-200 focus:border-amber-400/60 focus:outline-none"
                    >
                      <option value="">Select official…</option>
                      {officials.map((addr) => (
                        <option key={addr} value={addr}>
                          {shortAddress(addr)} ({addr.slice(0, 10)}…)
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !selectedOfficial}
                      onClick={() => onAssign(complaint.id, selectedOfficial)}
                      className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
                    >
                      Assign
                    </button>
                  </div>
                </div>
              )}

              {/* Resolve with mandatory proof CID */}
              {canResolve && (
                <div className="space-y-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                  <p className="text-xs font-semibold text-emerald-200">
                    Resolve Complaint (Proof CID Required)
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={128}
                      value={resolutionCid}
                      onChange={(e) => setResolutionCid(e.target.value)}
                      placeholder="IPFS Proof CID (e.g., Qm...)"
                      className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-400/60 focus:outline-none"
                    />
                    {isDemo && (
                      <button
                        type="button"
                        onClick={() => setResolutionCid(generateDemoCid(`res-${complaint.id}`))}
                        className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] font-medium text-zinc-300 hover:bg-white/10"
                      >
                        Demo CID
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    maxLength={280}
                    value={resolutionNote}
                    onChange={(e) => setResolutionNote(e.target.value)}
                    placeholder="Summary of resolution action"
                    className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-400/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || !resolutionCid.trim()}
                    onClick={async () => {
                      await onResolve(complaint.id, resolutionCid.trim(), resolutionNote.trim());
                      setResolutionCid('');
                      setResolutionNote('');
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Resolved with Proof
                  </button>
                </div>
              )}

              {/* Hint if user has no active action */}
              {!overdue && !canResolve && !(isOpen && (isAdmin || isOfficial)) && !isAdmin && (
                <p className="text-xs text-zinc-500">
                  Switch to <span className="text-zinc-300">Official</span> or{' '}
                  <span className="text-zinc-300">Admin</span> role to review, assign, or resolve.
                </p>
              )}
            </section>
          )}

          {/* Immutable Status Audit Timeline */}
          <section>
            <h3 className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Clock className="h-3.5 w-3.5" />
              Immutable Audit Timeline ({history.length})
            </h3>
            <ol className="relative space-y-4 border-l border-white/10 pl-5">
              {history.map((rec, idx) => {
                const rm = STATUS_META[rec.status] || STATUS_META[0];
                return (
                  <li key={`${rec.timestamp}-${idx}`} className="relative">
                    <span
                      className={`absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-[#0B0E14] ${rm.dot}`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-100">{rm.label}</span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {formatTimestamp(rec.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-300">{rec.note}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      Actor: {shortAddress(rec.actor)}
                    </p>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Evidence Trail */}
          <section className="space-y-3">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Paperclip className="h-3.5 w-3.5" />
              Supporting Evidence ({evidence.length})
            </h3>

            {evidence.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 px-4 py-3 text-xs text-zinc-500">
                No supplemental evidence attached yet.
              </p>
            ) : (
              <div className="space-y-2">
                {evidence.map((ev, i) => (
                  <div
                    key={`${ev.cid}-${i}`}
                    className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-zinc-300">
                        {shortAddress(ev.submitter)}
                      </span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {formatTimestamp(ev.timestamp)}
                      </span>
                    </div>
                    {ev.note && <p className="mt-1 text-zinc-300">{ev.note}</p>}
                    <a
                      href={ipfsUrl(ev.cid)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-amber-300/90 hover:underline"
                    >
                      ipfs://{ev.cid.slice(0, 22)}…
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            )}

            {canAttachEvidence && (
              <div className="space-y-2 rounded-xl border border-white/[0.07] bg-black/25 p-3">
                <p className="text-[11px] font-medium text-zinc-300">Attach Evidence</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={128}
                    value={evidenceCid}
                    onChange={(e) => setEvidenceCid(e.target.value)}
                    placeholder="IPFS CID"
                    className="flex-1 rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/50 focus:outline-none"
                  />
                  {isDemo && (
                    <button
                      type="button"
                      onClick={() => setEvidenceCid(generateDemoCid(`ev-${complaint.id}`))}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:bg-white/10"
                    >
                      Demo CID
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  maxLength={280}
                  value={evidenceNote}
                  onChange={(e) => setEvidenceNote(e.target.value)}
                  placeholder="Short description"
                  className="w-full rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/50 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy || !evidenceCid.trim()}
                  onClick={async () => {
                    await onAddEvidence(complaint.id, evidenceCid.trim(), evidenceNote.trim());
                    setEvidenceCid('');
                    setEvidenceNote('');
                  }}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-100 hover:bg-white/10 disabled:opacity-40"
                >
                  Append to Chain
                </button>
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
