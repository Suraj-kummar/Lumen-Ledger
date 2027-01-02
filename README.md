# Lumen Ledger — Decentralized Complaint System (DCS)

**Replacing "Admin God Mode" with verifiable, time-bound accountability.**

Lumen Ledger is a full-stack Web3 civic grievance platform built with **Solidity 0.8.20**, **Hardhat**, **React**, **Vite**, **Tailwind CSS**, and **ethers v6**. Complaint payloads stay off-chain on **IPFS** while cryptographic proofs (CIDs), timestamps, official assignments, audit timelines, and SLA escalations live immutably on-chain.

---

## Key Features

### Hardened Smart Contract (`contracts/Complaints.sol`)
- **Strict State Machine:**
  - `OPEN` → `IN_PROGRESS` (must happen **before** the 7-day SLA expires — officials cannot start a late review to dodge escalation)
  - `OPEN` → `ESCALATED` (callable by **anyone** once 7 days elapse)
  - `IN_PROGRESS` or `ESCALATED` → `RESOLVED` (requires a mandatory **IPFS resolution proof CID**)
  - `RESOLVED` is terminal; `wasEscalated` remains `true` forever so past SLA breaches cannot be hidden.
- **Role-Based Access Control (RBAC):** Multi-official allowlist (`addOfficial` / `removeOfficial`), explicit `assignOfficial`, and safe **two-step admin transfer** (`transferAdmin` → `acceptAdmin` / `cancelAdminTransfer`).
- **Audit Trail & Evidence:** Immutable `StatusRecord[]` history per complaint plus `addEvidence` so complainants, assigned officials, and admins can append supplemental IPFS CIDs while a case is active.
- **Gas-Efficient Design:** Custom Solidity errors, `calldata` inputs, bounded field/note lengths, O(1) live `getStats()` counters, and paginated `getComplaints(offset, limit, newestFirst)`.

### Web Dashboard (`frontend/`)
- **Dual Mode:**
  - **Sandbox Demo Mode** (works immediately with zero setup): Mirrors the contract's exact state machine in `localStorage` with a **Role Switcher** (Citizen / Official / Admin / Observer) and a **+7 Days virtual clock** button to test tamper-proof escalation live.
  - **Live Wallet Mode**: Connects to MetaMask or any EIP-1193 wallet via `ethers v6` and reads/writes directly against your deployed `Complaints` contract.
- **Full Operational UI:** KPI metrics strip, status/overdue/department/search filters, live 7-day SLA progress bars, one-click public escalation, audit timeline & evidence slide-over drawer, complaint submission modal, and governance/official management panel.

---

## Project Structure

```text
lumen-ledger/
├── contracts/
│   └── Complaints.sol         # Hardened smart contract (Solidity 0.8.20)
├── scripts/
│   └── deploy.js              # Deploy script (exports ABI + optional local seed data)
├── test/
│   └── Complaints.test.js     # Comprehensive Hardhat/Mocha test suite
├── frontend/                  # Vite + React + Tailwind + ethers v6 dashboard
│   ├── src/
│   │   ├── components/        # Card, Drawer, SubmitModal, AdminModal
│   │   ├── config/            # Exported contract ABI (+ local deployed.json)
│   │   ├── lib/               # Constants, error decoder, local sandbox store
│   │   └── App.jsx
│   └── package.json
├── hardhat.config.js          # Local, Sepolia & Polygon Amoy config
├── .env.example               # Environment variable template
└── package.json
```

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
npm --prefix frontend install
```

### 2. Compile & Run Tests
```bash
npm run compile
npm test
```

### 3. Run Local Blockchain + Deploy + Launch Dashboard
In terminal 1:
```bash
npm run node
```
In terminal 2:
```bash
npm run deploy:local
```
This deploys `Complaints`, exports the ABI & address to `frontend/src/config/deployed.json`, and seeds 3 sample complaints + 1 official.

In terminal 3:
```bash
npm run frontend:dev
```
Open `http://localhost:5173`. You can explore **Sandbox Demo Mode** immediately, or click **Connect Wallet** to interact with your local Hardhat node / testnet contract.

### 4. Deploy to Testnet (Sepolia / Polygon Amoy)
1. Copy `.env.example` to `.env` and fill in your RPC URL and `PRIVATE_KEY` (never commit `.env`).
2. Run:
   ```bash
   npm run deploy:sepolia
   # or
   npm run deploy:amoy
   ```

---

## Smart Contract Reference

| Function | Access | Purpose |
| --- | --- | --- |
| `submitComplaint(cid, department, category)` | Public | Log a new complaint with a 7-day SLA deadline |
| `startReview(id, note)` | Admin / Official | Move `OPEN` → `IN_PROGRESS` (blocked after 7 days) |
| `resolveComplaint(id, resolutionCid, note)` | Admin / Assigned Official | Resolve `IN_PROGRESS` or `ESCALATED` with mandatory proof CID |
| `triggerEscalation(id)` | **Everyone** | Escalate an `OPEN` complaint once 7 days expire |
| `addEvidence(id, cid, note)` | Complainant / Assigned / Admin | Append supplemental IPFS evidence while active |
| `assignOfficial(id, official)` | Admin | Assign an authorized official to a complaint |
| `addOfficial(addr)` / `removeOfficial(addr)` | Admin | Manage authorized official allowlist |
| `transferAdmin(newAdmin)` / `acceptAdmin()` | Admin / Pending Admin | Two-step admin ownership transfer |
| `getComplaints(offset, limit, newestFirst)` | View | Paginated complaints list |
| `getStats()` | View | O(1) live registry counters |
| `getStatusHistory(id)` / `getEvidence(id)` | View | Full immutable timeline and evidence arrays |
| `canEscalate(id)` | View | Check if an `OPEN` complaint is past SLA |

---

## License
MIT
