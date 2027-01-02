import { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserProvider, Contract, isAddress } from 'ethers';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FastForward,
  FilePlus2,
  Flame,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import complaintsAbi from './config/complaintsAbi.json';
import ComplaintCard from './components/ComplaintCard.jsx';
import ComplaintDrawer from './components/ComplaintDrawer.jsx';
import SubmitModal from './components/SubmitModal.jsx';
import AdminModal from './components/AdminModal.jsx';
import {
  DEPARTMENTS,
  SEVEN_DAYS_SEC,
  STATUS,
  ZERO_ADDRESS,
  parseContractError,
  shortAddress,
} from './lib/constants.js';
import {
  DEMO_ACCOUNTS,
  clearDemoState,
  computeStats,
  createDemoComplaint,
  createInitialDemoState,
  demoNowSec,
  loadDemoState,
  saveDemoState,
} from './lib/demoStore.js';

const CONTRACT_ADDR_KEY = 'lumen_ledger_contract_address';

function normalizeChainComplaint(c) {
  return {
    id: Number(c.id),
    complainant: c.complainant,
    cid: c.cid,
    department: c.department,
    category: c.category,
    timestamp: Number(c.timestamp),
    updatedAt: Number(c.updatedAt),
    escalationDeadline: Number(c.escalationDeadline),
    status: Number(c.status),
    assignedOfficial: c.assignedOfficial,
    resolutionCid: c.resolutionCid,
    resolutionNote: c.resolutionNote,
    wasEscalated: Boolean(c.wasEscalated),
  };
}

export default function App() {
  // Mode: 'demo' or 'live'
  const [mode, setMode] = useState('demo');
  const [demoState, setDemoState] = useState(() => loadDemoState());
  const [demoRole, setDemoRole] = useState('citizen');
  const [clockTick, setClockTick] = useState(() => Math.floor(Date.now() / 1000));

  // Live chain state
  const [contractAddress, setContractAddress] = useState(
    () => localStorage.getItem(CONTRACT_ADDR_KEY) || ''
  );
  const [provider, setProvider] = useState(null);
  const [signer, setSigner] = useState(null);
  const [walletAddress, setWalletAddress] = useState('');
  const [chainId, setChainId] = useState(null);
  const [liveComplaints, setLiveComplaints] = useState([]);
  const [liveStats, setLiveStats] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    escalated: 0,
    totalEscalated: 0,
  });
  const [liveAdmin, setLiveAdmin] = useState(ZERO_ADDRESS);
  const [livePendingAdmin, setLivePendingAdmin] = useState(ZERO_ADDRESS);
  const [liveOfficials, setLiveOfficials] = useState([]);
  const [liveHistory, setLiveHistory] = useState({});
  const [liveEvidence, setLiveEvidence] = useState({});

  // UI state
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedId, setSelectedId] = useState(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist demo state
  useEffect(() => {
    saveDemoState(demoState);
  }, [demoState]);

  // Update live countdown clock every 30s
  useEffect(() => {
    const id = setInterval(() => setClockTick(Math.floor(Date.now() / 1000)), 30000);
    return () => clearInterval(id);
  }, []);

  // Optional auto-load deployed.json if served in dev/build
  useEffect(() => {
    if (contractAddress) return;
    const modules = import.meta.glob('./config/deployed.json', { eager: true });
    const entry = modules['./config/deployed.json'];
    const deployedAddr = entry?.default?.address || entry?.address;
    if (deployedAddr && isAddress(deployedAddr)) {
      setContractAddress(deployedAddr);
    }
  }, [contractAddress]);

  // Fetch live chain state
  const refreshLiveData = useCallback(
    async (overrideProvider, overrideAddr) => {
      const p = overrideProvider || provider;
      const addr = overrideAddr || contractAddress;
      if (!p || !addr || !isAddress(addr)) return;

      try {
        const readContract = new Contract(addr, complaintsAbi, p);
        const [totalBn, statsRaw, adminAddr, pendingAddr, officialsList] =
          await Promise.all([
            readContract.complaintCount(),
            readContract.getStats(),
            readContract.admin(),
            readContract.pendingAdmin(),
            readContract.getOfficials(),
          ]);

        const total = Number(totalBn);
        const page = total > 0 ? await readContract.getComplaints(0, total, true) : [];

        setLiveComplaints(page.map(normalizeChainComplaint));
        setLiveStats({
          total: Number(statsRaw.total),
          open: Number(statsRaw.open),
          inProgress: Number(statsRaw.inProgress),
          resolved: Number(statsRaw.resolved),
          escalated: Number(statsRaw.escalated),
          totalEscalated: Number(statsRaw.totalEscalated),
        });
        setLiveAdmin(adminAddr);
        setLivePendingAdmin(pendingAddr);
        setLiveOfficials([...officialsList]);
      } catch (err) {
        showToast(parseContractError(err), 'error');
      }
    },
    [provider, contractAddress, showToast]
  );

  // Load history & evidence for selected live complaint
  const refreshSelectedDetails = useCallback(
    async (targetId, overrideProvider, overrideAddr) => {
      const idToFetch = targetId ?? selectedId;
      const p = overrideProvider || provider;
      const addr = overrideAddr || contractAddress;
      if (mode !== 'live' || !idToFetch || !p || !isAddress(addr)) return;
      try {
        const rc = new Contract(addr, complaintsAbi, p);
        const [h, e] = await Promise.all([
          rc.getStatusHistory(idToFetch),
          rc.getEvidence(idToFetch),
        ]);
        setLiveHistory((prev) => ({
          ...prev,
          [idToFetch]: h.map((r) => ({
            status: Number(r.status),
            actor: r.actor,
            timestamp: Number(r.timestamp),
            note: r.note,
          })),
        }));
        setLiveEvidence((prev) => ({
          ...prev,
          [idToFetch]: e.map((ev) => ({
            submitter: ev.submitter,
            cid: ev.cid,
            note: ev.note,
            timestamp: Number(ev.timestamp),
          })),
        }));
      } catch {
        // ignore if complaint missing on selected network
      }
    },
    [mode, selectedId, provider, contractAddress]
  );

  useEffect(() => {
    refreshSelectedDetails(selectedId);
  }, [selectedId, refreshSelectedDetails]);

  const connectWallet = async () => {
    if (!window.ethereum) {
      showToast('No Ethereum wallet detected. Install MetaMask or keep exploring Sandbox Demo.', 'error');
      return;
    }
    try {
      const bp = new BrowserProvider(window.ethereum);
      await bp.send('eth_requestAccounts', []);
      const s = await bp.getSigner();
      const addr = await s.getAddress();
      const net = await bp.getNetwork();

      setProvider(bp);
      setSigner(s);
      setWalletAddress(addr);
      setChainId(Number(net.chainId));
      setMode('live');

      if (contractAddress && isAddress(contractAddress)) {
        await refreshLiveData(bp, contractAddress);
        showToast(`Connected ${shortAddress(addr)} on chain ${net.chainId}.`);
      } else {
        setAdminOpen(true);
        showToast('Wallet connected! Paste your deployed Complaints contract address to sync.');
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    }
  };

  // Active derived context
  const isDemo = mode === 'demo';
  const nowSec = isDemo ? clockTick + (demoState.timeOffsetSec || 0) : clockTick;
  const userAddress = isDemo ? DEMO_ACCOUNTS[demoRole].address : walletAddress;
  const adminAddress = isDemo ? demoState.admin : liveAdmin;
  const pendingAdmin = isDemo ? demoState.pendingAdmin : livePendingAdmin;
  const officials = isDemo ? demoState.officials : liveOfficials;

  const isAdmin =
    Boolean(userAddress) &&
    Boolean(adminAddress) &&
    userAddress.toLowerCase() === adminAddress.toLowerCase();

  const isOfficial =
    Boolean(userAddress) &&
    officials.some((o) => o.toLowerCase() === userAddress.toLowerCase());

  const allComplaints = isDemo ? demoState.complaints : liveComplaints;
  const stats = useMemo(
    () => (isDemo ? computeStats(demoState.complaints) : liveStats),
    [isDemo, demoState.complaints, liveStats]
  );

  const overdueCount = useMemo(
    () =>
      allComplaints.filter(
        (c) => c.status === STATUS.OPEN && nowSec >= c.escalationDeadline
      ).length,
    [allComplaints, nowSec]
  );

  const resolutionRate =
    stats.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 0;

  const departments = useMemo(() => {
    const set = new Set(DEPARTMENTS);
    allComplaints.forEach((c) => set.add(c.department));
    return ['ALL', ...Array.from(set)];
  }, [allComplaints]);

  const filteredComplaints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allComplaints
      .filter((c) => {
        if (statusFilter === 'OVERDUE') {
          if (!(c.status === STATUS.OPEN && nowSec >= c.escalationDeadline)) return false;
        } else if (statusFilter !== 'ALL' && c.status !== Number(statusFilter)) {
          return false;
        }
        if (deptFilter !== 'ALL' && c.department !== deptFilter) return false;
        if (q) {
          const hay = `${c.id} ${c.cid} ${c.department} ${c.category} ${c.title || ''} ${c.complainant}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'oldest') return a.id - b.id;
        if (sortBy === 'urgent') {
          const aOpen = a.status === STATUS.OPEN ? 0 : 1;
          const bOpen = b.status === STATUS.OPEN ? 0 : 1;
          if (aOpen !== bOpen) return aOpen - bOpen;
          return a.escalationDeadline - b.escalationDeadline;
        }
        return b.id - a.id;
      });
  }, [allComplaints, statusFilter, deptFilter, searchQuery, sortBy, nowSec]);

  const selectedComplaint = useMemo(
    () => allComplaints.find((c) => c.id === selectedId) || null,
    [allComplaints, selectedId]
  );

  const selectedHistory = selectedId
    ? isDemo
      ? demoState.history[selectedId] || []
      : liveHistory[selectedId] || []
    : [];

  const selectedEvidence = selectedId
    ? isDemo
      ? demoState.evidence[selectedId] || []
      : liveEvidence[selectedId] || []
    : [];

  // Contract write helper (live)
  const getWriteContract = () => {
    if (!signer) throw new Error('Connect a wallet first.');
    if (!isAddress(contractAddress)) throw new Error('Configure a valid contract address first.');
    return new Contract(contractAddress, complaintsAbi, signer);
  };

  // --- Handlers ---
  const handleSaveContractAddress = async (addr) => {
    if (addr && !isAddress(addr)) {
      showToast('Invalid Ethereum contract address.', 'error');
      return;
    }
    setContractAddress(addr);
    localStorage.setItem(CONTRACT_ADDR_KEY, addr);
    if (provider && addr) {
      await refreshLiveData(provider, addr);
      showToast('Contract address updated and synced.');
    } else {
      showToast('Contract address saved.');
    }
  };

  const handleSubmitComplaint = async ({ cid, department, category, title }) => {
    setBusy(true);
    try {
      if (isDemo) {
        setDemoState((prev) =>
          createDemoComplaint(prev, userAddress, { cid, department, category, title })
        );
        showToast('Complaint logged to local sandbox ledger with 7-day SLA.');
      } else {
        const wc = getWriteContract();
        const tx = await wc.submitComplaint(cid, department, category);
        showToast('Transaction submitted — waiting for confirmation…');
        await tx.wait();
        await refreshLiveData();
        showToast('Complaint permanently anchored on-chain.');
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleStartReview = async (id, note) => {
    setBusy(true);
    try {
      if (isDemo) {
        const now = demoNowSec(demoState);
        setDemoState((prev) => {
          const target = prev.complaints.find((c) => c.id === id);
          if (!target) return prev;
          if (!isAdmin && !isOfficial) throw new Error('Unauthorized');
          if (target.status !== STATUS.OPEN) throw new Error('InvalidStatusTransition');
          if (now >= target.escalationDeadline) throw new Error('EscalationPeriodExpired');
          const entryNote = note?.trim() || 'Review started';
          return {
            ...prev,
            complaints: prev.complaints.map((c) =>
              c.id === id
                ? {
                    ...c,
                    status: STATUS.IN_PROGRESS,
                    updatedAt: now,
                    assignedOfficial:
                      c.assignedOfficial === ZERO_ADDRESS ? userAddress : c.assignedOfficial,
                  }
                : c
            ),
            history: {
              ...prev.history,
              [id]: [
                ...(prev.history[id] || []),
                { status: STATUS.IN_PROGRESS, actor: userAddress, timestamp: now, note: entryNote },
              ],
            },
          };
        });
        showToast(`Complaint #${id} moved to In Progress.`);
      } else {
        const wc = getWriteContract();
        const tx = await wc.startReview(id, note || '');
        await tx.wait();
        await Promise.all([refreshLiveData(), refreshSelectedDetails(id)]);
        showToast(`Complaint #${id} moved to In Progress on-chain.`);
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = async (id, resolutionCid, resolutionNote) => {
    setBusy(true);
    try {
      if (isDemo) {
        const now = demoNowSec(demoState);
        setDemoState((prev) => {
          const target = prev.complaints.find((c) => c.id === id);
          if (!target) return prev;
          if (
            target.status !== STATUS.IN_PROGRESS &&
            target.status !== STATUS.ESCALATED
          ) {
            throw new Error('InvalidStatusTransition');
          }
          if (
            !isAdmin &&
            target.assignedOfficial.toLowerCase() !== userAddress.toLowerCase()
          ) {
            throw new Error('NotAssignedOfficial');
          }
          if (!resolutionCid.trim()) throw new Error('InvalidInput');
          const entryNote = resolutionNote || resolutionCid;
          return {
            ...prev,
            complaints: prev.complaints.map((c) =>
              c.id === id
                ? {
                    ...c,
                    status: STATUS.RESOLVED,
                    updatedAt: now,
                    resolutionCid,
                    resolutionNote,
                  }
                : c
            ),
            history: {
              ...prev.history,
              [id]: [
                ...(prev.history[id] || []),
                { status: STATUS.RESOLVED, actor: userAddress, timestamp: now, note: entryNote },
              ],
            },
          };
        });
        showToast(`Complaint #${id} resolved with IPFS proof.`);
      } else {
        const wc = getWriteContract();
        const tx = await wc.resolveComplaint(id, resolutionCid, resolutionNote || '');
        await tx.wait();
        await Promise.all([refreshLiveData(), refreshSelectedDetails(id)]);
        showToast(`Complaint #${id} resolved on-chain.`);
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleEscalate = async (id) => {
    setBusy(true);
    setBusyId(id);
    try {
      if (isDemo) {
        const now = demoNowSec(demoState);
        setDemoState((prev) => {
          const target = prev.complaints.find((c) => c.id === id);
          if (!target) return prev;
          if (target.status !== STATUS.OPEN) throw new Error('InvalidStatusTransition');
          if (now < target.escalationDeadline) throw new Error('EscalationPeriodNotElapsed');
          return {
            ...prev,
            complaints: prev.complaints.map((c) =>
              c.id === id
                ? {
                    ...c,
                    status: STATUS.ESCALATED,
                    wasEscalated: true,
                    updatedAt: now,
                  }
                : c
            ),
            history: {
              ...prev.history,
              [id]: [
                ...(prev.history[id] || []),
                {
                  status: STATUS.ESCALATED,
                  actor: userAddress,
                  timestamp: now,
                  note: 'Escalated after SLA expiry',
                },
              ],
            },
          };
        });
        showToast(`Complaint #${id} escalated publicly! SLA breach permanently logged.`);
      } else {
        const wc = getWriteContract();
        const tx = await wc.triggerEscalation(id);
        await tx.wait();
        await Promise.all([refreshLiveData(), refreshSelectedDetails(id)]);
        showToast(`Complaint #${id} escalated on-chain.`);
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
      setBusyId(null);
    }
  };

  const handleAssignOfficial = async (id, officialAddr) => {
    setBusy(true);
    try {
      if (isDemo) {
        if (!isAdmin) throw new Error('Unauthorized');
        const now = demoNowSec(demoState);
        setDemoState((prev) => ({
          ...prev,
          complaints: prev.complaints.map((c) =>
            c.id === id ? { ...c, assignedOfficial: officialAddr, updatedAt: now } : c
          ),
        }));
        showToast(`Assigned ${shortAddress(officialAddr)} to complaint #${id}.`);
      } else {
        const wc = getWriteContract();
        const tx = await wc.assignOfficial(id, officialAddr);
        await tx.wait();
        await refreshLiveData();
        showToast(`Assigned official on-chain.`);
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddEvidence = async (id, cid, note) => {
    setBusy(true);
    try {
      if (isDemo) {
        const now = demoNowSec(demoState);
        setDemoState((prev) => ({
          ...prev,
          evidence: {
            ...prev.evidence,
            [id]: [
              ...(prev.evidence[id] || []),
              { submitter: userAddress, cid, note, timestamp: now },
            ],
          },
        }));
        showToast('Evidence appended to complaint record.');
      } else {
        const wc = getWriteContract();
        const tx = await wc.addEvidence(id, cid, note || '');
        await tx.wait();
        await Promise.all([refreshLiveData(), refreshSelectedDetails(id)]);
        showToast('Evidence added on-chain.');
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAddOfficial = async (addr) => {
    setBusy(true);
    try {
      if (!isAddress(addr)) throw new Error('InvalidAddress');
      if (isDemo) {
        setDemoState((prev) => {
          if (prev.officials.some((o) => o.toLowerCase() === addr.toLowerCase())) {
            throw new Error('OfficialAlreadyAdded');
          }
          return { ...prev, officials: [...prev.officials, addr] };
        });
        showToast(`Added official ${shortAddress(addr)}.`);
      } else {
        const wc = getWriteContract();
        const tx = await wc.addOfficial(addr);
        await tx.wait();
        await refreshLiveData();
        showToast(`Added official ${shortAddress(addr)} on-chain.`);
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveOfficial = async (addr) => {
    setBusy(true);
    try {
      if (isDemo) {
        setDemoState((prev) => ({
          ...prev,
          officials: prev.officials.filter((o) => o.toLowerCase() !== addr.toLowerCase()),
        }));
        showToast(`Removed official ${shortAddress(addr)}.`);
      } else {
        const wc = getWriteContract();
        const tx = await wc.removeOfficial(addr);
        await tx.wait();
        await refreshLiveData();
        showToast(`Removed official ${shortAddress(addr)} on-chain.`);
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleTransferAdmin = async (addr) => {
    setBusy(true);
    try {
      if (!isAddress(addr)) throw new Error('InvalidAddress');
      if (isDemo) {
        setDemoState((prev) => ({ ...prev, pendingAdmin: addr }));
        showToast(`Initiated two-step admin transfer to ${shortAddress(addr)}.`);
      } else {
        const wc = getWriteContract();
        const tx = await wc.transferAdmin(addr);
        await tx.wait();
        await refreshLiveData();
        showToast('Pending admin set on-chain.');
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelAdminTransfer = async () => {
    setBusy(true);
    try {
      if (isDemo) {
        setDemoState((prev) => ({ ...prev, pendingAdmin: ZERO_ADDRESS }));
        showToast('Pending admin transfer cancelled.');
      } else {
        const wc = getWriteContract();
        const tx = await wc.cancelAdminTransfer();
        await tx.wait();
        await refreshLiveData();
        showToast('Pending admin transfer cancelled on-chain.');
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptAdmin = async () => {
    setBusy(true);
    try {
      if (isDemo) {
        setDemoState((prev) => ({
          ...prev,
          admin: prev.pendingAdmin,
          pendingAdmin: ZERO_ADDRESS,
        }));
        showToast('Admin ownership transferred.');
      } else {
        const wc = getWriteContract();
        const tx = await wc.acceptAdmin();
        await tx.wait();
        await refreshLiveData();
        showToast('Admin ownership accepted on-chain.');
      }
    } catch (err) {
      showToast(parseContractError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const fastForwardSevenDays = () => {
    setDemoState((prev) => ({
      ...prev,
      timeOffsetSec: (prev.timeOffsetSec || 0) + SEVEN_DAYS_SEC + 60,
    }));
    showToast('Simulated clock jumped +7 days. Open complaints past SLA are now escalatable!');
  };

  const resetDemo = () => {
    clearDemoState();
    setDemoState(createInitialDemoState());
    setSelectedId(null);
    showToast('Sandbox demo reset to initial dataset.');
  };

  return (
    <div className="lumen-grid-bg min-h-screen text-zinc-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#080A0F]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-400/20 to-amber-600/10 shadow-inner">
              <Sparkles className="h-4 w-4 text-amber-300" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                Lumen Ledger
              </h1>
              <p className="hidden text-[11px] text-zinc-400 sm:block">
                Tamper-Proof Civic Grievance Registry
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Mode Switch */}
            <button
              type="button"
              onClick={() => (mode === 'live' ? setMode('demo') : connectWallet())}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === 'live'
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                  : 'border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === 'live' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {mode === 'live'
                ? `Live · ${shortAddress(walletAddress)}${chainId ? ` (${chainId})` : ''}`
                : 'Sandbox Demo'}
            </button>

            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.09]"
            >
              <Shield className="h-3.5 w-3.5 text-amber-300" />
              <span className="hidden sm:inline">Governance</span>
            </button>

            {mode === 'demo' ? (
              <button
                type="button"
                onClick={connectWallet}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.09]"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Connect Wallet</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => refreshLiveData()}
                title="Refresh from chain"
                className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-zinc-300 hover:bg-white/[0.09]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setSubmitOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-zinc-950 shadow-sm shadow-amber-950 transition-colors hover:bg-amber-300"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              File Complaint
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6">
        {/* Sandbox Simulator Bar */}
        {isDemo && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/20 bg-amber-500/[0.06] px-4 py-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-amber-200">Simulate Role:</span>
              {Object.values(DEMO_ACCOUNTS).map((acc) => (
                <button
                  key={acc.key}
                  type="button"
                  onClick={() => setDemoRole(acc.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    demoRole === acc.key
                      ? 'bg-amber-400 text-zinc-950 shadow-xs'
                      : 'border border-white/10 bg-black/25 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {acc.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {demoState.timeOffsetSec > 0 && (
                <span className="rounded-md bg-black/35 px-2 py-1 font-mono text-[10px] text-amber-300">
                  +{Math.round(demoState.timeOffsetSec / 86400)}d virtual clock
                </span>
              )}
              <button
                type="button"
                onClick={fastForwardSevenDays}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/12 px-2.5 py-1.5 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
              >
                <FastForward className="h-3.5 w-3.5" />
                +7 Days (Test SLA)
              </button>
              <button
                type="button"
                onClick={resetDemo}
                title="Reset demo data"
                className="rounded-lg border border-white/10 bg-black/25 p-1.5 text-zinc-400 hover:bg-white/10 hover:text-zinc-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* KPI Metrics Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-2xl border border-white/[0.07] bg-[#0D1017]/85 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              Total Logged
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-white">{stats.total}</p>
            <p className="mt-1 text-[11px] text-zinc-500">Immutable records</p>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-[#0D1017]/85 p-4">
            <p className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-amber-400/90">
              <Clock className="h-3 w-3" />
              Open
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-amber-300">{stats.open}</p>
            <p className="mt-1 text-[11px] text-zinc-500">
              {overdueCount > 0 ? (
                <span className="font-medium text-rose-300">{overdueCount} past 7d SLA</span>
              ) : (
                'All within SLA'
              )}
            </p>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-[#0D1017]/85 p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-sky-400/90">
              In Progress
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-sky-300">{stats.inProgress}</p>
            <p className="mt-1 text-[11px] text-zinc-500">Assigned to officials</p>
          </div>
          <div className="rounded-2xl border border-rose-500/20 bg-[#0D1017]/85 p-4">
            <p className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-rose-400">
              <Flame className="h-3 w-3" />
              Escalated
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-rose-300">{stats.escalated}</p>
            <p className="mt-1 text-[11px] text-zinc-500">
              {stats.totalEscalated} total SLA breaches
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-emerald-500/20 bg-[#0D1017]/85 p-4 sm:col-span-1">
            <p className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-emerald-400">
              <CheckCircle2 className="h-3 w-3" />
              Resolved
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-emerald-300">{stats.resolved}</p>
            <p className="mt-1 text-[11px] text-zinc-500">{resolutionRate}% resolution rate</p>
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        <section className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'ALL', label: 'All' },
              { id: String(STATUS.OPEN), label: 'Open' },
              { id: 'OVERDUE', label: overdueCount > 0 ? `SLA Overdue (${overdueCount})` : 'SLA Overdue' },
              { id: String(STATUS.IN_PROGRESS), label: 'In Progress' },
              { id: String(STATUS.ESCALATED), label: 'Escalated' },
              { id: String(STATUS.RESOLVED), label: 'Resolved' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === pill.id
                    ? pill.id === 'OVERDUE' || pill.id === String(STATUS.ESCALATED)
                      ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                      : 'border-amber-400/50 bg-amber-400/15 text-amber-200'
                    : 'border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, CID, dept…"
                className="w-full rounded-xl border border-white/10 bg-[#0D1017] py-2 pl-9 pr-3 text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/50 focus:outline-none"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#0D1017] px-3 py-2 text-xs text-zinc-200 focus:border-amber-400/50 focus:outline-none"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'ALL' ? 'All Departments' : d}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#0D1017] px-3 py-2 text-xs text-zinc-200 focus:border-amber-400/50 focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="urgent">SLA Urgent</option>
            </select>
          </div>
        </section>

        {/* Complaint Grid */}
        {filteredComplaints.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-[#0D1017]/50 px-6 py-16 text-center">
            <AlertTriangle className="h-8 w-8 text-zinc-600" />
            <p className="mt-3 text-sm font-medium text-zinc-300">No complaints match your filter</p>
            <p className="mt-1 text-xs text-zinc-500">
              {mode === 'live' && !contractAddress
                ? 'Connect a wallet and set your deployed contract address in Governance.'
                : 'Try clearing filters or file a new immutable complaint.'}
            </p>
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredComplaints.map((c) => (
              <ComplaintCard
                key={c.id}
                complaint={c}
                nowSec={nowSec}
                onSelect={(item) => setSelectedId(item.id)}
                onEscalate={handleEscalate}
                busyId={busyId}
              />
            ))}
          </section>
        )}
      </main>

      {/* Modals & Drawers */}
      <ComplaintDrawer
        complaint={selectedComplaint}
        history={selectedHistory}
        evidence={selectedEvidence}
        nowSec={nowSec}
        userAddress={userAddress}
        isAdmin={isAdmin}
        isOfficial={isOfficial}
        officials={officials}
        isDemo={isDemo}
        busy={busy}
        onClose={() => setSelectedId(null)}
        onStartReview={handleStartReview}
        onResolve={handleResolve}
        onEscalate={handleEscalate}
        onAssign={handleAssignOfficial}
        onAddEvidence={handleAddEvidence}
      />

      <SubmitModal
        open={submitOpen}
        isDemo={isDemo}
        busy={busy}
        onClose={() => setSubmitOpen(false)}
        onSubmit={handleSubmitComplaint}
      />

      <AdminModal
        open={adminOpen}
        mode={mode}
        contractAddress={contractAddress}
        onSaveContractAddress={handleSaveContractAddress}
        adminAddress={adminAddress}
        pendingAdmin={pendingAdmin}
        userAddress={userAddress}
        isAdmin={isAdmin}
        officials={officials}
        busy={busy}
        onClose={() => setAdminOpen(false)}
        onAddOfficial={handleAddOfficial}
        onRemoveOfficial={handleRemoveOfficial}
        onTransferAdmin={handleTransferAdmin}
        onCancelAdminTransfer={handleCancelAdminTransfer}
        onAcceptAdmin={handleAcceptAdmin}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-2xl backdrop-blur-md ${
            toast.type === 'error'
              ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
              : 'border-emerald-500/35 bg-[#0F1815]/95 text-emerald-100'
          }`}
        >
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
