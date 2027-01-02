import { useState } from 'react';
import { FilePlus2, Sparkles, X } from 'lucide-react';
import { CATEGORIES, DEPARTMENTS, generateDemoCid } from '../lib/constants.js';

export default function SubmitModal({ open, isDemo, busy, onClose, onSubmit }) {
  const [department, setDepartment] = useState(DEPARTMENTS[0]);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [cid, setCid] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const finalCid = cid.trim();
    if (!finalCid || !department.trim() || !category.trim()) return;
    await onSubmit({
      cid: finalCid,
      department: department.trim(),
      category: category.trim(),
      title: title.trim(),
    });
    setTitle('');
    setCid('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-white/10 bg-[#0D1017] p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-zinc-50">
              <FilePlus2 className="h-5 w-5 text-amber-400" />
              File Immutable Complaint
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Only the IPFS CID and metadata are logged on-chain. A 7-day public SLA starts
              automatically upon confirmation.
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Department</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-400/60 focus:outline-none"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-zinc-100 focus:border-amber-400/60 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isDemo && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Headline Summary <span className="text-zinc-500">(stored off-chain / demo UI)</span>
              </label>
              <input
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Broken streetlight outside East Park entrance"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 focus:border-amber-400/60 focus:outline-none"
              />
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-300">IPFS Content ID (CID)</label>
              <span className="font-mono text-[10px] text-zinc-500">{cid.length}/128</span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                required
                maxLength={128}
                value={cid}
                onChange={(e) => setCid(e.target.value)}
                placeholder="Qm... or bafy..."
                className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 font-mono text-xs text-zinc-100 placeholder-zinc-500 focus:border-amber-400/60 focus:outline-none"
              />
              {isDemo && (
                <button
                  type="button"
                  onClick={() => setCid(generateDemoCid(`${department}-${category}-${title}`))}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/12 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate
                </button>
              )}
            </div>
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Pin your complaint JSON & photos on Pinata / Web3.Storage and paste the resulting CID.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.07] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !cid.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-300 disabled:opacity-45"
            >
              {busy ? 'Submitting…' : 'Submit to Ledger'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
