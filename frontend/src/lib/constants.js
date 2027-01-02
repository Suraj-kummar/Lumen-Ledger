export const STATUS = {
  OPEN: 0,
  IN_PROGRESS: 1,
  RESOLVED: 2,
  ESCALATED: 3,
};

export const STATUS_META = {
  0: {
    label: 'Open',
    dot: 'bg-amber-400',
    badge: 'bg-amber-500/12 text-amber-300 border-amber-500/25',
    bar: 'bg-amber-400',
  },
  1: {
    label: 'In Progress',
    dot: 'bg-sky-400',
    badge: 'bg-sky-500/12 text-sky-300 border-sky-500/25',
    bar: 'bg-sky-400',
  },
  2: {
    label: 'Resolved',
    dot: 'bg-emerald-400',
    badge: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25',
    bar: 'bg-emerald-400',
  },
  3: {
    label: 'Escalated',
    dot: 'bg-rose-400',
    badge: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
    bar: 'bg-rose-500',
  },
};

export const DEPARTMENTS = [
  'Public Works',
  'Water Supply',
  'Municipal Lighting',
  'Traffic & Transit',
  'Public Health',
  'Sanitation',
  'Civic Administration',
];

export const CATEGORIES = [
  'Road Safety',
  'Service Outage',
  'Maintenance',
  'Corruption',
  'Safety Hazard',
  'Billing Dispute',
  'Negligence',
];

export const SEVEN_DAYS_SEC = 7 * 24 * 60 * 60;
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

export function shortAddress(addr) {
  if (!addr || addr === ZERO_ADDRESS) return 'Unassigned';
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function shortCid(cid) {
  if (!cid) return '';
  if (cid.length <= 16) return cid;
  return `${cid.slice(0, 8)}…${cid.slice(-6)}`;
}

export function formatTimestamp(unixSec) {
  if (!unixSec) return '—';
  const d = new Date(Number(unixSec) * 1000);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRelativeTime(unixSec, nowSec) {
  const diff = Number(unixSec) - nowSec;
  const abs = Math.abs(diff);
  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const mins = Math.floor((abs % 3600) / 60);

  let text = '';
  if (days > 0) text = `${days}d ${hours}h`;
  else if (hours > 0) text = `${hours}h ${mins}m`;
  else text = `${Math.max(mins, 1)}m`;

  return diff >= 0 ? `${text} left` : `${text} overdue`;
}

export function ipfsUrl(cid) {
  return `https://ipfs.io/ipfs/${encodeURIComponent(cid)}`;
}

export function generateDemoCid(seed) {
  const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let hash = 2166136261;
  const input = `${seed}:${Date.now()}:${Math.random()}`;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let out = 'Qm';
  let state = hash >>> 0;
  for (let i = 0; i < 44; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    out += chars[state % chars.length];
  }
  return out;
}

export function parseContractError(err) {
  if (!err) return 'Transaction failed.';
  const msg = err?.shortMessage || err?.reason || err?.message || String(err);
  if (msg.includes('Unauthorized')) return 'Your active wallet does not have permission for this action.';
  if (msg.includes('EscalationPeriodExpired')) return 'SLA expired: officials cannot start review after 7 days to dodge escalation.';
  if (msg.includes('EscalationPeriodNotElapsed')) return 'The 7-day SLA window has not elapsed yet.';
  if (msg.includes('InvalidStatusTransition')) return 'This status transition is not allowed by the state machine.';
  if (msg.includes('NotAssignedOfficial')) return 'Only the assigned official or admin can resolve this complaint.';
  if (msg.includes('OfficialAlreadyAdded')) return 'This address is already registered as an official.';
  if (msg.includes('OfficialNotFound')) return 'Address is not a registered official.';
  if (msg.includes('InvalidInput')) return 'Please check required fields and length limits (max 128 chars, notes 280 chars).';
  if (msg.includes('InvalidAddress')) return 'Please enter a valid non-zero Ethereum address.';
  if (msg.includes('user rejected') || err?.code === 'ACTION_REJECTED') return 'Transaction was cancelled in wallet.';
  return msg.length > 180 ? `${msg.slice(0, 180)}…` : msg;
}
