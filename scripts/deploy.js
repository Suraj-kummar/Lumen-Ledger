const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

async function main() {
  const networkName = hre.network.name;
  const chainId = Number((await hre.ethers.provider.getNetwork()).chainId);
  const signers = await hre.ethers.getSigners();
  const deployer = signers[0];

  console.log(`Deploying Complaints contract to ${networkName} (chainId: ${chainId})...`);
  console.log(`Deployer (admin): ${deployer.address}`);

  const Complaints = await hre.ethers.getContractFactory("Complaints");
  const complaints = await Complaints.deploy();
  await complaints.waitForDeployment();

  const contractAddress = await complaints.getAddress();
  console.log(`Complaints deployed to: ${contractAddress}`);

  // Register optional initial officials from INITIAL_OFFICIALS env var
  const rawOfficials = process.env.INITIAL_OFFICIALS || "";
  const initialOfficials = rawOfficials
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  for (const official of initialOfficials) {
    if (!hre.ethers.isAddress(official)) {
      console.warn(`Skipping invalid official address: ${official}`);
      continue;
    }
    const tx = await complaints.addOfficial(official);
    await tx.wait();
    console.log(`Added official: ${official}`);
  }

  // Export ABI & deployment metadata for the frontend
  const artifact = await hre.artifacts.readArtifact("Complaints");
  const frontendConfigDir = path.join(__dirname, "..", "frontend", "src", "config");
  fs.mkdirSync(frontendConfigDir, { recursive: true });

  fs.writeFileSync(
    path.join(frontendConfigDir, "complaintsAbi.json"),
    JSON.stringify(artifact.abi, null, 2)
  );

  const deployedInfo = {
    address: contractAddress,
    chainId,
    network: networkName,
    admin: deployer.address,
    deployedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    path.join(frontendConfigDir, "deployed.json"),
    JSON.stringify(deployedInfo, null, 2)
  );
  console.log(`Saved frontend deployment metadata to frontend/src/config/deployed.json`);

  // Optionally seed realistic sample records on local dev networks
  const isLocal = networkName === "localhost" || networkName === "hardhat";
  const shouldSeed = isLocal && process.env.SEED_DEMO !== "false";

  if (shouldSeed && signers.length >= 4) {
    const [, official1, citizen1, citizen2] = signers;
    console.log("Seeding sample local data...");

    await (await complaints.addOfficial(official1.address)).wait();

    await (
      await complaints
        .connect(citizen1)
        .submitComplaint(
          "QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco",
          "Public Works",
          "Road Safety"
        )
    ).wait();

    await (
      await complaints
        .connect(citizen2)
        .submitComplaint(
          "QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG",
          "Water Supply",
          "Service Outage"
        )
    ).wait();

    await (
      await complaints
        .connect(official1)
        .startReview(2, "Field team dispatched to inspect main valve.")
    ).wait();

    await (
      await complaints
        .connect(citizen1)
        .submitComplaint(
          "QmZ4tDuvesekSs4qM5ZBKpXiZGun7S2CYtEZRB3DYXkjGx",
          "Municipal Lighting",
          "Maintenance"
        )
    ).wait();

    await (
      await complaints
        .connect(deployer)
        .assignOfficial(3, official1.address)
    ).wait();
    await (
      await complaints
        .connect(official1)
        .startReview(3, "Replacement LED units ordered.")
    ).wait();
    await (
      await complaints
        .connect(official1)
        .resolveComplaint(
          3,
          "QmT5NvUtoM5nWFfrQdVrFtvGfKFmG7AHE8P34isapyhCxX",
          "Replaced 6 streetlights along Sector 14 crosswalk."
        )
    ).wait();

    console.log("Seeded 3 complaints and 1 official for local exploration.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
