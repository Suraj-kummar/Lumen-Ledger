import { useState } from 'react';
import {
  Link2,
  Shield,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { ZERO_ADDRESS, shortAddress } from '../lib/constants.js';

export default function AdminModal({
  open,
  mode,
  contractAddress,
  onSaveContractAddress,
  adminAddress,
  pendingAdmin,
  userAddress,
  isAdmin,
  officials,
  busy,
  onClose,
  onAddOfficial,
  onRemoveOfficial,
  onTransferAdmin,
  onCancelAdminTransfer,
  onAcceptAdmin,
}) {
  const [newOfficial, setNewOfficial] = useState('');
  const [newAdmin, setNewAdmin] = useState('');
  const [addrInput, setAddrInput] = useState(contractAddress || '');

  if (!open) return null;

  const isPendingAdmin =
    pendingAdmin &&
    pendingAdmin !== ZERO_ADDRESS &&
    userAddress &&
    pendingAdmin.toLowerCase() === userAddress.toLowerCase();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0D1017] p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-zinc-50">
              <Shield className="h-5 w-5 text-amber-400" />
              Governance & Contract Settings
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Manage official allowlists, two-step admin ownership, and live contract binding.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Contract binding */}
          <section className="space-y-2 rounded-xl border border-white/[0.07] bg-black/30 p-4">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Link2 className="h-3.5 w-3.5" />
              Live Contract Address
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={addrInput}
                onChange={(e) => setAddrInput(e.target.value)}
                placeholder="0x... deployed Complaints address"
                className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onSaveContractAddress(addrInput.trim())}
                className="rounded-lg border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
              >
                Save
              </button>
            </div>
            <p className="text-[11px] text-zinc-500">
              Active mode:{' '}
              <span className="font-medium text-zinc-300">
                {mode === 'live' ? 'Live Wallet (EIP-1193)' : 'Local Sandbox Demo'}
              </span>
            </p>
          </section>

          {/* Officials list */}
          <section className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Authorized Officials ({officials.length})
            </h3>
            {officials.length === 0 ? (
              <p className="text-xs text-zinc-500">No officials registered yet.</p>
            ) : (
              <ul className="space-y-2">
                {officials.map((addr) => (
                  <li
                    key={addr}
                    className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-black/30 px-3 py-2"
                  >
                    <span className="font-mono text-xs text-zinc-200">{addr}</span>
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRemoveOfficial(addr)}
                        className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                        title="Remove official"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {isAdmin && (
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newOfficial}
                  onChange={(e) => setNewOfficial(e.target.value)}
                  placeholder="0x... wallet address"
                  className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/60 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy || !newOfficial.trim()}
                  onClick={async () => {
                    await onAddOfficial(newOfficial.trim());
                    setNewOfficial('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-300 disabled:opacity-40"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            )}
          </section>

          {/* Two-step admin transfer */}
          <section className="space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Admin Ownership (Two-Step)
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-zinc-500">Current Admin</p>
                <p className="mt-0.5 font-mono text-zinc-200">{shortAddress(adminAddress)}</p>
              </div>
              <div>
                <p className="text-zinc-500">Pending Admin</p>
                <p className="mt-0.5 font-mono text-zinc-200">
                  {pendingAdmin && pendingAdmin !== ZERO_ADDRESS
                    ? shortAddress(pendingAdmin)
                    : 'None'}
                </p>
              </div>
            </div>

            {isPendingAdmin && (
              <button
                type="button"
                disabled={busy}
                onClick={onAcceptAdmin}
                className="w-full rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
              >
                Accept Admin Role
              </button>
            )}

            {isAdmin && (
              <div className="space-y-2 pt-1">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newAdmin}
                    onChange={(e) => setNewAdmin(e.target.value)}
                    placeholder="0x... new admin address"
                    className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || !newAdmin.trim()}
                    onClick={async () => {
                      await onTransferAdmin(newAdmin.trim());
                      setNewAdmin('');
                    }}
                    className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-100 hover:bg-white/10 disabled:opacity-40"
                  >
                    Initiate
                  </button>
                </div>
                {pendingAdmin && pendingAdmin !== ZERO_ADDRESS && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onCancelAdminTransfer}
                    className="text-[11px] text-rose-300 hover:underline"
                  >
                    Cancel pending transfer
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
