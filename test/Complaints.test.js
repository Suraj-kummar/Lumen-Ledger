const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("Complaints (Lumen Ledger)", function () {
  const SEVEN_DAYS = 7 * 24 * 60 * 60;
  const SAMPLE_CID = "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco";
  const EVIDENCE_CID = "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG";
  const RESOLUTION_CID = "QmT5NvUtoM5nWFfrQdVrFtvGfKFmG7AHE8P34isapyhCxX";

  let complaints;
  let admin;
  let official1;
  let official2;
  let citizen1;
  let citizen2;
  let stranger;

  beforeEach(async function () {
    [admin, official1, official2, citizen1, citizen2, stranger] =
      await ethers.getSigners();
    const Complaints = await ethers.getContractFactory("Complaints");
    complaints = await Complaints.deploy();
    await complaints.waitForDeployment();
  });

  describe("Deployment & Admin Transfer", function () {
    it("sets the deployer as admin", async function () {
      expect(await complaints.admin()).to.equal(admin.address);
      expect(await complaints.pendingAdmin()).to.equal(ethers.ZeroAddress);
    });

    it("supports safe two-step admin transfer", async function () {
      await expect(
        complaints.connect(citizen1).transferAdmin(citizen1.address)
      ).to.be.revertedWithCustomError(complaints, "Unauthorized");

      await expect(
        complaints.transferAdmin(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(complaints, "InvalidAddress");

      await expect(complaints.transferAdmin(citizen1.address))
        .to.emit(complaints, "AdminTransferInitiated")
        .withArgs(admin.address, citizen1.address);

      await expect(
        complaints.connect(stranger).acceptAdmin()
      ).to.be.revertedWithCustomError(complaints, "Unauthorized");

      await expect(complaints.connect(citizen1).acceptAdmin())
        .to.emit(complaints, "AdminTransferred")
        .withArgs(admin.address, citizen1.address);

      expect(await complaints.admin()).to.equal(citizen1.address);
      expect(await complaints.pendingAdmin()).to.equal(ethers.ZeroAddress);
    });

    it("allows cancelling a pending admin transfer", async function () {
      await expect(
        complaints.cancelAdminTransfer()
      ).to.be.revertedWithCustomError(complaints, "NoPendingAdmin");

      await complaints.transferAdmin(citizen1.address);
      await expect(complaints.cancelAdminTransfer())
        .to.emit(complaints, "AdminTransferCancelled")
        .withArgs(admin.address, citizen1.address);

      expect(await complaints.pendingAdmin()).to.equal(ethers.ZeroAddress);
    });
  });

  describe("Official Role Management", function () {
    it("lets admin add and remove officials cleanly", async function () {
      await expect(
        complaints.connect(citizen1).addOfficial(official1.address)
      ).to.be.revertedWithCustomError(complaints, "Unauthorized");

      await expect(
        complaints.addOfficial(ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(complaints, "InvalidAddress");

      await expect(complaints.addOfficial(official1.address))
        .to.emit(complaints, "OfficialAdded")
        .withArgs(official1.address, admin.address);

      await complaints.addOfficial(official2.address);
      expect(await complaints.isOfficial(official1.address)).to.equal(true);
      expect(await complaints.getOfficials()).to.deep.equal([
        official1.address,
        official2.address,
      ]);

      await expect(
        complaints.addOfficial(official1.address)
      ).to.be.revertedWithCustomError(complaints, "OfficialAlreadyAdded");

      // Swap-and-pop removal preserves remaining official
      await expect(complaints.removeOfficial(official1.address))
        .to.emit(complaints, "OfficialRemoved")
        .withArgs(official1.address, admin.address);

      expect(await complaints.isOfficial(official1.address)).to.equal(false);
      expect(await complaints.getOfficials()).to.deep.equal([official2.address]);

      await expect(
        complaints.removeOfficial(official1.address)
      ).to.be.revertedWithCustomError(complaints, "OfficialNotFound");
    });
  });

  describe("Submission & Validation", function () {
    it("records complaint metadata, deadline, history, and stats", async function () {
      const tx = await complaints
        .connect(citizen1)
        .submitComplaint(SAMPLE_CID, "Public Works", "Road Safety");
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);
      const expectedDeadline = block.timestamp + SEVEN_DAYS;

      await expect(tx)
        .to.emit(complaints, "ComplaintSubmitted")
        .withArgs(
          1,
          citizen1.address,
          SAMPLE_CID,
          "Public Works",
          "Road Safety",
          expectedDeadline
        );

      const c = await complaints.getComplaint(1);
      expect(c.id).to.equal(1);
      expect(c.complainant).to.equal(citizen1.address);
      expect(c.cid).to.equal(SAMPLE_CID);
      expect(c.department).to.equal("Public Works");
      expect(c.category).to.equal("Road Safety");
      expect(c.status).to.equal(0); // OPEN
      expect(c.escalationDeadline).to.equal(expectedDeadline);
      expect(c.assignedOfficial).to.equal(ethers.ZeroAddress);
      expect(c.wasEscalated).to.equal(false);

      const history = await complaints.getStatusHistory(1);
      expect(history.length).to.equal(1);
      expect(history[0].status).to.equal(0);
      expect(history[0].actor).to.equal(citizen1.address);

      const userIds = await complaints.getUserComplaints(citizen1.address);
      expect(userIds).to.deep.equal([1n]);

      const stats = await complaints.getStats();
      expect(stats.total).to.equal(1);
      expect(stats.open).to.equal(1);
    });

    it("rejects empty or oversized inputs", async function () {
      await expect(
        complaints.submitComplaint("", "Dept", "Cat")
      ).to.be.revertedWithCustomError(complaints, "InvalidInput");

      await expect(
        complaints.submitComplaint(SAMPLE_CID, "", "Cat")
      ).to.be.revertedWithCustomError(complaints, "InvalidInput");

      await expect(
        complaints.submitComplaint(SAMPLE_CID, "Dept", "")
      ).to.be.revertedWithCustomError(complaints, "InvalidInput");

      const tooLong = "a".repeat(129);
      await expect(
        complaints.submitComplaint(tooLong, "Dept", "Cat")
      ).to.be.revertedWithCustomError(complaints, "InvalidInput");
    });

    it("reverts on non-existent complaint IDs", async function () {
      await expect(
        complaints.getComplaint(999)
      ).to.be.revertedWithCustomError(complaints, "ComplaintNotFound");
      await expect(
        complaints.triggerEscalation(0)
      ).to.be.revertedWithCustomError(complaints, "ComplaintNotFound");
    });
  });

  describe("Lifecycle & Strict State Machine", function () {
    beforeEach(async function () {
      await complaints.addOfficial(official1.address);
      await complaints.addOfficial(official2.address);
      await complaints
        .connect(citizen1)
        .submitComplaint(SAMPLE_CID, "Traffic", "Corruption");
    });

    it("prevents skipping directly from OPEN to RESOLVED", async function () {
      await expect(
        complaints.resolveComplaint(1, RESOLUTION_CID, "Trying to skip")
      ).to.be.revertedWithCustomError(complaints, "InvalidStatusTransition");
    });

    it("allows official to start review and auto-assigns them", async function () {
      await expect(
        complaints.connect(citizen2).startReview(1, "Unauthorized")
      ).to.be.revertedWithCustomError(complaints, "Unauthorized");

      await expect(
        complaints.connect(official1).startReview(1, "Investigation started")
      )
        .to.emit(complaints, "OfficialAssigned")
        .withArgs(1, ethers.ZeroAddress, official1.address, official1.address)
        .and.to.emit(complaints, "StatusUpdated")
        .withArgs(1, 0, 1, official1.address, "Investigation started");

      const c = await complaints.getComplaint(1);
      expect(c.status).to.equal(1); // IN_PROGRESS
      expect(c.assignedOfficial).to.equal(official1.address);

      const stats = await complaints.getStats();
      expect(stats.open).to.equal(0);
      expect(stats.inProgress).to.equal(1);
    });

    it("enforces resolution proof CID and assigned official / admin permissions", async function () {
      await complaints.connect(official1).startReview(1, "Reviewing");

      // Unassigned official cannot resolve
      await expect(
        complaints
          .connect(official2)
          .resolveComplaint(1, RESOLUTION_CID, "Not mine")
      ).to.be.revertedWithCustomError(complaints, "NotAssignedOfficial");

      // Empty resolution CID rejected
      await expect(
        complaints.connect(official1).resolveComplaint(1, "", "No proof")
      ).to.be.revertedWithCustomError(complaints, "InvalidInput");

      // Assigned official resolves with proof
      await expect(
        complaints
          .connect(official1)
          .resolveComplaint(1, RESOLUTION_CID, "Case closed with report")
      ).to.emit(complaints, "ComplaintResolved");

      const c = await complaints.getComplaint(1);
      expect(c.status).to.equal(2); // RESOLVED
      expect(c.resolutionCid).to.equal(RESOLUTION_CID);
      expect(c.resolutionNote).to.equal("Case closed with report");

      // Terminal state: cannot transition further or assign
      await expect(
        complaints
          .connect(admin)
          .resolveComplaint(1, RESOLUTION_CID, "Duplicate resolve")
      ).to.be.revertedWithCustomError(complaints, "InvalidStatusTransition");

      await expect(
        complaints.assignOfficial(1, official2.address)
      ).to.be.revertedWithCustomError(complaints, "InvalidStatusTransition");
    });

    it("lets admin reassign officials explicitly", async function () {
      await expect(
        complaints.connect(official1).assignOfficial(1, official1.address)
      ).to.be.revertedWithCustomError(complaints, "Unauthorized");

      await expect(
        complaints.assignOfficial(1, stranger.address)
      ).to.be.revertedWithCustomError(complaints, "OfficialNotFound");

      await expect(complaints.assignOfficial(1, official2.address))
        .to.emit(complaints, "OfficialAssigned")
        .withArgs(1, ethers.ZeroAddress, official2.address, admin.address);

      const c = await complaints.getComplaint(1);
      expect(c.assignedOfficial).to.equal(official2.address);
    });
  });

  describe("Tamper-Proof Time-Bound Escalation", function () {
    beforeEach(async function () {
      await complaints.addOfficial(official1.address);
      await complaints
        .connect(citizen1)
        .submitComplaint(SAMPLE_CID, "Health", "Negligence");
    });

    it("blocks escalation before 7 days", async function () {
      expect(await complaints.canEscalate(1)).to.equal(false);
      await expect(
        complaints.connect(stranger).triggerEscalation(1)
      ).to.be.revertedWithCustomError(complaints, "EscalationPeriodNotElapsed");
    });

    it("blocks late startReview after 7 days so officials cannot dodge escalation", async function () {
      await time.increase(SEVEN_DAYS);
      expect(await complaints.canEscalate(1)).to.equal(true);

      await expect(
        complaints.connect(admin).startReview(1, "Late attempt")
      ).to.be.revertedWithCustomError(complaints, "EscalationPeriodExpired");
    });

    it("allows anyone to escalate after 7 days and still allows resolution with proof", async function () {
      await time.increase(SEVEN_DAYS + 1);

      await expect(complaints.connect(stranger).triggerEscalation(1))
        .to.emit(complaints, "ComplaintEscalated");

      let c = await complaints.getComplaint(1);
      expect(c.status).to.equal(3); // ESCALATED
      expect(c.wasEscalated).to.equal(true);

      let stats = await complaints.getStats();
      expect(stats.open).to.equal(0);
      expect(stats.escalated).to.equal(1);
      expect(stats.totalEscalated).to.equal(1);

      // Cannot escalate twice
      await expect(
        complaints.triggerEscalation(1)
      ).to.be.revertedWithCustomError(complaints, "InvalidStatusTransition");

      // Admin assigns official and resolves the escalated complaint with proof
      await complaints.assignOfficial(1, official1.address);
      await complaints
        .connect(official1)
        .resolveComplaint(1, RESOLUTION_CID, "Resolved after escalation");

      c = await complaints.getComplaint(1);
      expect(c.status).to.equal(2); // RESOLVED
      expect(c.wasEscalated).to.equal(true); // SLA breach stays permanently visible!

      stats = await complaints.getStats();
      expect(stats.escalated).to.equal(0);
      expect(stats.resolved).to.equal(1);
      expect(stats.totalEscalated).to.equal(1);
    });

    it("does not allow escalation once IN_PROGRESS within SLA", async function () {
      await complaints.connect(official1).startReview(1, "Acknowledged on time");
      await time.increase(SEVEN_DAYS + 10);

      expect(await complaints.canEscalate(1)).to.equal(false);
      await expect(
        complaints.triggerEscalation(1)
      ).to.be.revertedWithCustomError(complaints, "InvalidStatusTransition");
    });
  });

  describe("Evidence Trail & Pagination", function () {
    it("allows complainant and assigned official to attach evidence until resolved", async function () {
      await complaints.addOfficial(official1.address);
      await complaints
        .connect(citizen1)
        .submitComplaint(SAMPLE_CID, "Municipal", "Waste");

      await expect(
        complaints
          .connect(stranger)
          .addEvidence(1, EVIDENCE_CID, "Not involved")
      ).to.be.revertedWithCustomError(complaints, "Unauthorized");

      await expect(
        complaints
          .connect(citizen1)
          .addEvidence(1, EVIDENCE_CID, "Updated photo from site")
      ).to.emit(complaints, "EvidenceAdded");

      await complaints.connect(official1).startReview(1, "Reviewing");
      await complaints
        .connect(official1)
        .addEvidence(1, RESOLUTION_CID, "Inspection memo");

      const list = await complaints.getEvidence(1);
      expect(list.length).to.equal(2);
      expect(list[0].submitter).to.equal(citizen1.address);
      expect(list[1].submitter).to.equal(official1.address);

      await complaints
        .connect(official1)
        .resolveComplaint(1, RESOLUTION_CID, "Cleared");

      await expect(
        complaints.connect(citizen1).addEvidence(1, EVIDENCE_CID, "Too late")
      ).to.be.revertedWithCustomError(complaints, "InvalidStatusTransition");
    });

    it("paginates complaints oldest-first and newest-first", async function () {
      for (let i = 1; i <= 5; i++) {
        await complaints
          .connect(citizen1)
          .submitComplaint(`QmHash${i}`, "Dept", "Cat");
      }

      const newest = await complaints.getComplaints(0, 2, true);
      expect(newest.map((c) => Number(c.id))).to.deep.equal([5, 4]);

      const nextPage = await complaints.getComplaints(2, 2, true);
      expect(nextPage.map((c) => Number(c.id))).to.deep.equal([3, 2]);

      const oldest = await complaints.getComplaints(0, 3, false);
      expect(oldest.map((c) => Number(c.id))).to.deep.equal([1, 2, 3]);

      const outOfBounds = await complaints.getComplaints(10, 5, true);
      expect(outOfBounds.length).to.equal(0);
    });
  });
});
