import { SEVEN_DAYS_SEC, STATUS, ZERO_ADDRESS } from './constants.js';

const STORAGE_KEY = 'lumen_ledger_demo_v2';

export const DEMO_ACCOUNTS = {
  citizen: {
    key: 'citizen',
    label: 'Citizen',
    address: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    badge: 'Submitter',
  },
  official: {
    key: 'official',
    label: 'Official',
    address: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    badge: 'Assigned Official',
  },
  admin: {
    key: 'admin',
    label: 'Admin',
    address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
    badge: 'Contract Admin',
  },
  observer: {
    key: 'observer',
    label: 'Observer',
    address: '0x90F79bf6EB2c4f870365E785982E1f101E93b906',
    badge: 'Public Viewer',
  },
};

export function createInitialDemoState() {
  const now = Math.floor(Date.now() / 1000);
  const admin = DEMO_ACCOUNTS.admin.address;
  const official = DEMO_ACCOUNTS.official.address;
  const citizen = DEMO_ACCOUNTS.citizen.address;
  const observer = DEMO_ACCOUNTS.observer.address;
  const day = 86400;

  return {
    timeOffsetSec: 0,
    admin,
    pendingAdmin: ZERO_ADDRESS,
    officials: [official, '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65'],
    complaints: [
      {
        id: 1,
        complainant: citizen,
        cid: 'QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco',
        department: 'Public Works',
        category: 'Road Safety',
        timestamp: now - 8 * day - 5 * 3600,
        updatedAt: now - 8 * day - 5 * 3600,
        escalationDeadline: now - 1 * day - 5 * 3600,
        status: STATUS.OPEN,
        assignedOfficial: ZERO_ADDRESS,
        resolutionCid: '',
        resolutionNote: '',
        wasEscalated: false,
        title: 'Collapsed storm drain cover near Central Station crosswalk',
      },
      {
        id: 2,
        complainant: observer,
        cid: 'QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG',
        department: 'Water Supply',
        category: 'Service Outage',
        timestamp: now - 3 * day,
        updatedAt: now - 2 * day + 7200,
        escalationDeadline: now + 4 * day,
        status: STATUS.IN_PROGRESS,
        assignedOfficial: official,
        resolutionCid: '',
        resolutionNote: '',
        wasEscalated: false,
        title: 'Recurring low water pressure across Ward 12 residential blocks',
      },
      {
        id: 3,
        complainant: citizen,
        cid: 'QmZ4tDuvesekSs4qM5ZBKpXiZGun7S2CYtEZRB3DYXkjGx',
        department: 'Municipal Lighting',
        category: 'Maintenance',
        timestamp: now - 11 * day,
        updatedAt: now - 5 * day,
        escalationDeadline: now - 4 * day,
        status: STATUS.RESOLVED,
        assignedOfficial: official,
        resolutionCid: 'QmT5NvUtoM5nWFfrQdVrFtvGfKFmG7AHE8P34isapyhCxX',
        resolutionNote: 'Replaced 6 LED fixtures along Sector 14 pedestrian walkway; night lux test verified.',
        wasEscalated: false,
        title: 'Darkened pedestrian overpass lighting along Sector 14',
      },
      {
        id: 4,
        complainant: observer,
        cid: 'QmPZ9gcCEpqKTo6aq61g2nXGUhM4iCL3ewB6LDXZCtioEB',
        department: 'Traffic & Transit',
        category: 'Corruption',
        timestamp: now - 14 * day,
        updatedAt: now - 6 * day,
        escalationDeadline: now - 7 * day,
        status: STATUS.ESCALATED,
        assignedOfficial: ZERO_ADDRESS,
        resolutionCid: '',
        resolutionNote: '',
        wasEscalated: true,
        title: 'Unreceipted fines reported at Highway Toll Gate 3',
      },
      {
        id: 5,
        complainant: citizen,
        cid: 'QmQPeNsJPyVWPFDVHb77w8G42Fvo15z4bG2X8D2GhfbSXc',
        department: 'Sanitation',
        category: 'Safety Hazard',
        timestamp: now - 1 * day - 4 * 3600,
        updatedAt: now - 1 * day - 4 * 3600,
        escalationDeadline: now + 5 * day + 20 * 3600,
        status: STATUS.OPEN,
        assignedOfficial: ZERO_ADDRESS,
        resolutionCid: '',
        resolutionNote: '',
        wasEscalated: false,
        title: 'Overflowing biomedical waste bin behind District Clinic B',
      },
    ],
    history: {
      1: [
        {
          status: STATUS.OPEN,
          actor: citizen,
          timestamp: now - 8 * day - 5 * 3600,
          note: 'Complaint submitted',
        },
      ],
      2: [
        {
          status: STATUS.OPEN,
          actor: observer,
          timestamp: now - 3 * day,
          note: 'Complaint submitted',
        },
        {
          status: STATUS.IN_PROGRESS,
          actor: official,
          timestamp: now - 2 * day + 7200,
          note: 'Field crew dispatched to inspect Ward 12 main valve.',
        },
      ],
      3: [
        {
          status: STATUS.OPEN,
          actor: citizen,
          timestamp: now - 11 * day,
          note: 'Complaint submitted',
        },
        {
          status: STATUS.IN_PROGRESS,
          actor: official,
          timestamp: now - 9 * day,
          note: 'Replacement LED units ordered from municipal inventory.',
        },
        {
          status: STATUS.RESOLVED,
          actor: official,
          timestamp: now - 5 * day,
          note: 'Replaced 6 LED fixtures along Sector 14 pedestrian walkway; night lux test verified.',
        },
      ],
      4: [
        {
          status: STATUS.OPEN,
          actor: observer,
          timestamp: now - 14 * day,
          note: 'Complaint submitted',
        },
        {
          status: STATUS.ESCALATED,
          actor: citizen,
          timestamp: now - 6 * day,
          note: 'Escalated after SLA expiry',
        },
      ],
      5: [
        {
          status: STATUS.OPEN,
          actor: citizen,
          timestamp: now - 1 * day - 4 * 3600,
          note: 'Complaint submitted',
        },
      ],
    },
    evidence: {
      1: [
        {
          submitter: citizen,
          cid: 'QmNnooDu7bfjPFoTZYxMNLWUQJyrVwtbZg5gBMjTezGAJN',
          note: 'Added daytime photo showing exposed grate depth.',
          timestamp: now - 7 * day,
        },
      ],
      4: [
        {
          submitter: observer,
          cid: 'QmbWqxBEKC3P8tqsKc98xmWNzrzDtRLMiMPL8wBuTGsMnR',
          note: 'Uploaded dashcam timestamp clip metadata.',
          timestamp: now - 12 * day,
        },
      ],
    },
  };
}

export function loadDemoState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialDemoState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.complaints)) {
      return createInitialDemoState();
    }
    return parsed;
  } catch {
    return createInitialDemoState();
  }
}

export function saveDemoState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota failures
  }
}

export function clearDemoState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function computeStats(complaints) {
  let open = 0;
  let inProgress = 0;
  let resolved = 0;
  let escalated = 0;
  let totalEscalated = 0;

  for (const c of complaints) {
    if (c.status === STATUS.OPEN) open++;
    else if (c.status === STATUS.IN_PROGRESS) inProgress++;
    else if (c.status === STATUS.RESOLVED) resolved++;
    else if (c.status === STATUS.ESCALATED) escalated++;
    if (c.wasEscalated) totalEscalated++;
  }

  return {
    total: complaints.length,
    open,
    inProgress,
    resolved,
    escalated,
    totalEscalated,
  };
}

export function demoNowSec(state) {
  return Math.floor(Date.now() / 1000) + (state.timeOffsetSec || 0);
}

export function createDemoComplaint(state, actor, { cid, department, category, title }) {
  const now = demoNowSec(state);
  const newId = state.complaints.length + 1;
  const complaint = {
    id: newId,
    complainant: actor,
    cid: cid.trim(),
    department: department.trim(),
    category: category.trim(),
    timestamp: now,
    updatedAt: now,
    escalationDeadline: now + SEVEN_DAYS_SEC,
    status: STATUS.OPEN,
    assignedOfficial: ZERO_ADDRESS,
    resolutionCid: '',
    resolutionNote: '',
    wasEscalated: false,
    title: title ? title.trim() : '',
  };

  return {
    ...state,
    complaints: [...state.complaints, complaint],
    history: {
      ...state.history,
      [newId]: [
        {
          status: STATUS.OPEN,
          actor,
          timestamp: now,
          note: 'Complaint submitted',
        },
      ],
    },
  };
}
