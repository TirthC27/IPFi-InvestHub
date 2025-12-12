import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

interface DeployedContracts {
  adminRegistry: string;
  crewNFT: string;
  paymentSplitterFactory: string;
  fractionFactory: string;
  assetTokenFactory: string;
  remixLinker: string;
  network: string;
  chainId: number;
  deployer: string;
  timestamp: string;
}

async function main() {
  console.log("🚀 Starting IPFi Platform Deployment...\n");

  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();

  console.log("📋 Deployment Configuration:");
  console.log(`   Network: ${network.name}`);
  console.log(`   Chain ID: ${network.chainId}`);
  console.log(`   Deployer: ${deployer.address}`);
  console.log(`   Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH\n`);

  // Platform fee configuration
  const platformFeeBps = 250; // 2.5%
  const platformFeeRecipient = deployer.address;

  // Deploy AdminRegistry
  console.log("1️⃣  Deploying AdminRegistry...");
  const AdminRegistry = await ethers.getContractFactory("AdminRegistry");
  const adminRegistry = await AdminRegistry.deploy(platformFeeRecipient, platformFeeBps);
  await adminRegistry.waitForDeployment();
  const adminRegistryAddress = await adminRegistry.getAddress();
  console.log(`   ✅ AdminRegistry deployed to: ${adminRegistryAddress}\n`);

  // Deploy CrewNFT
  console.log("2️⃣  Deploying CrewNFT...");
  const CrewNFT = await ethers.getContractFactory("CrewNFT");
  const crewNFT = await CrewNFT.deploy(adminRegistryAddress);
  await crewNFT.waitForDeployment();
  const crewNFTAddress = await crewNFT.getAddress();
  console.log(`   ✅ CrewNFT deployed to: ${crewNFTAddress}\n`);

  // Deploy PaymentSplitterFactory
  console.log("3️⃣  Deploying PaymentSplitterFactory...");
  const PaymentSplitterFactory = await ethers.getContractFactory("PaymentSplitterFactory");
  const paymentSplitterFactory = await PaymentSplitterFactory.deploy(adminRegistryAddress);
  await paymentSplitterFactory.waitForDeployment();
  const paymentSplitterFactoryAddress = await paymentSplitterFactory.getAddress();
  console.log(`   ✅ PaymentSplitterFactory deployed to: ${paymentSplitterFactoryAddress}\n`);

  // Set NFT contract in PaymentSplitterFactory
  console.log("   Setting NFT contract in PaymentSplitterFactory...");
  await paymentSplitterFactory.setNFTContract(crewNFTAddress);
  console.log("   ✅ NFT contract set\n");

  // Deploy FractionFactory
  console.log("4️⃣  Deploying FractionFactory...");
  const FractionFactory = await ethers.getContractFactory("FractionFactory");
  const fractionFactory = await FractionFactory.deploy();
  await fractionFactory.waitForDeployment();
  const fractionFactoryAddress = await fractionFactory.getAddress();
  console.log(`   ✅ FractionFactory deployed to: ${fractionFactoryAddress}\n`);

  // Set NFT contract in FractionFactory
  console.log("   Setting NFT contract in FractionFactory...");
  await fractionFactory.setNFTContract(crewNFTAddress);
  console.log("   ✅ NFT contract set\n");

  // Deploy AssetTokenFactory (New 10,000 token per asset system)
  console.log("5️⃣  Deploying AssetTokenFactory...");
  const AssetTokenFactory = await ethers.getContractFactory("AssetTokenFactory");
  const assetTokenFactory = await AssetTokenFactory.deploy();
  await assetTokenFactory.waitForDeployment();
  const assetTokenFactoryAddress = await assetTokenFactory.getAddress();
  console.log(`   ✅ AssetTokenFactory deployed to: ${assetTokenFactoryAddress}\n`);

  // Deploy RemixLinker
  console.log("6️⃣  Deploying RemixLinker...");
  const RemixLinker = await ethers.getContractFactory("RemixLinker");
  const remixLinker = await RemixLinker.deploy(crewNFTAddress);
  await remixLinker.waitForDeployment();
  const remixLinkerAddress = await remixLinker.getAddress();
  console.log(`   ✅ RemixLinker deployed to: ${remixLinkerAddress}\n`);

  // Register contracts in AdminRegistry
  console.log("7️⃣  Registering contracts in AdminRegistry...");
  await adminRegistry.setRegisteredContract(crewNFTAddress, true);
  await adminRegistry.setRegisteredContract(paymentSplitterFactoryAddress, true);
  await adminRegistry.setRegisteredContract(fractionFactoryAddress, true);
  await adminRegistry.setRegisteredContract(assetTokenFactoryAddress, true);
  await adminRegistry.setRegisteredContract(remixLinkerAddress, true);
  console.log("   ✅ All contracts registered\n");

  // Set authorized operators
  console.log("8️⃣  Setting authorized operators...");
  await adminRegistry.setOperator(deployer.address, true);
  console.log("   ✅ Deployer set as authorized operator\n");

  // Prepare deployment info
  const deployedContracts: DeployedContracts = {
    adminRegistry: adminRegistryAddress,
    crewNFT: crewNFTAddress,
    paymentSplitterFactory: paymentSplitterFactoryAddress,
    fractionFactory: fractionFactoryAddress,
    assetTokenFactory: assetTokenFactoryAddress,
    remixLinker: remixLinkerAddress,
    network: network.name,
    chainId: Number(network.chainId),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };

  // Save deployment info
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const deploymentFile = path.join(deploymentsDir, `${network.chainId}.json`);
  fs.writeFileSync(deploymentFile, JSON.stringify(deployedContracts, null, 2));

  console.log("═══════════════════════════════════════════════════════════");
  console.log("🎉 IPFi Platform Deployment Complete!");
  console.log("═══════════════════════════════════════════════════════════");
  console.log("\n📝 Deployed Contracts:");
  console.log(`   AdminRegistry:          ${adminRegistryAddress}`);
  console.log(`   CrewNFT:                ${crewNFTAddress}`);
  console.log(`   PaymentSplitterFactory: ${paymentSplitterFactoryAddress}`);
  console.log(`   FractionFactory:        ${fractionFactoryAddress}`);
  console.log(`   AssetTokenFactory:      ${assetTokenFactoryAddress}`);
  console.log(`   RemixLinker:            ${remixLinkerAddress}`);
  console.log(`\n📁 Deployment saved to: ${deploymentFile}`);
  console.log("═══════════════════════════════════════════════════════════\n");

  return deployedContracts;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
