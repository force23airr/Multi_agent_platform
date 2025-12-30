/**
 * Deployment Script for RWA Token Contracts
 *
 * Deploys:
 * 1. RWATokenFactory - Factory for creating new tokens
 * 2. Sample RWAToken - Example token for testing
 */

const hre = require("hardhat");

async function main() {
  console.log("🚀 Starting deployment...\n");

  // Get deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deployer address:", deployer.address);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Deployer balance:", hre.ethers.formatEther(balance), "ETH\n");

  // Get network info
  const network = await hre.ethers.provider.getNetwork();
  console.log("Network:", network.name, "(chainId:", network.chainId.toString(), ")\n");

  // =============================================================================
  // DEPLOY FACTORY
  // =============================================================================

  console.log("📦 Deploying RWATokenFactory...");

  const RWATokenFactory = await hre.ethers.getContractFactory("RWATokenFactory");
  const factory = await RWATokenFactory.deploy(
    deployer.address,  // owner
    deployer.address   // fee recipient
  );

  await factory.waitForDeployment();
  const factoryAddress = await factory.getAddress();

  console.log("✅ RWATokenFactory deployed to:", factoryAddress);

  // =============================================================================
  // DEPLOY SAMPLE TOKEN
  // =============================================================================

  console.log("\n📦 Deploying sample RWAToken via factory...");

  const sampleTokenParams = {
    name: "Sample Real Estate Token",
    symbol: "SRET",
    initialSupply: hre.ethers.parseEther("1000000"), // 1 million tokens
    admin: deployer.address,
    assetType: "real_estate",
    assetId: "sample-property-001"
  };

  const tx = await factory.deployToken(
    sampleTokenParams.name,
    sampleTokenParams.symbol,
    sampleTokenParams.initialSupply,
    sampleTokenParams.admin,
    sampleTokenParams.assetType,
    sampleTokenParams.assetId
  );

  const receipt = await tx.wait();

  // Get token address from event
  const tokenDeployedEvent = receipt.logs.find(
    log => log.fragment && log.fragment.name === 'TokenDeployed'
  );

  let sampleTokenAddress;
  if (tokenDeployedEvent) {
    sampleTokenAddress = tokenDeployedEvent.args[0];
  } else {
    // Fallback: get from factory
    sampleTokenAddress = await factory.tokenByAssetId(sampleTokenParams.assetId);
  }

  console.log("✅ Sample RWAToken deployed to:", sampleTokenAddress);

  // =============================================================================
  // VERIFY TOKEN DEPLOYMENT
  // =============================================================================

  console.log("\n🔍 Verifying deployment...");

  const RWAToken = await hre.ethers.getContractFactory("RWAToken");
  const sampleToken = RWAToken.attach(sampleTokenAddress);

  const tokenInfo = await sampleToken.getTokenInfo();
  console.log("\nToken Info:");
  console.log("  Name:", tokenInfo[0]);
  console.log("  Symbol:", tokenInfo[1]);
  console.log("  Total Supply:", hre.ethers.formatEther(tokenInfo[2]));
  console.log("  Asset Type:", tokenInfo[3]);
  console.log("  Asset ID:", tokenInfo[4]);
  console.log("  Current Holders:", tokenInfo[6].toString());

  // Check deployer balance
  const deployerBalance = await sampleToken.balanceOf(deployer.address);
  console.log("  Deployer Balance:", hre.ethers.formatEther(deployerBalance));

  // =============================================================================
  // DEPLOYMENT SUMMARY
  // =============================================================================

  console.log("\n" + "=".repeat(60));
  console.log("📋 DEPLOYMENT SUMMARY");
  console.log("=".repeat(60));
  console.log("\n  Network:", network.name);
  console.log("  Chain ID:", network.chainId.toString());
  console.log("\n  Contracts Deployed:");
  console.log("  ├── RWATokenFactory:", factoryAddress);
  console.log("  └── Sample RWAToken:", sampleTokenAddress);
  console.log("\n  Gas Used:");
  console.log("  └── Sample Token Deployment:", receipt.gasUsed.toString());

  // Save deployment info to file
  const deploymentInfo = {
    network: network.name,
    chainId: network.chainId.toString(),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: {
      RWATokenFactory: factoryAddress,
      SampleRWAToken: sampleTokenAddress
    },
    sampleTokenParams
  };

  console.log("\n📁 Deployment Info (JSON):");
  console.log(JSON.stringify(deploymentInfo, null, 2));

  // =============================================================================
  // VERIFICATION INSTRUCTIONS
  // =============================================================================

  if (network.chainId !== 31337n) { // Not localhost
    console.log("\n" + "=".repeat(60));
    console.log("🔐 VERIFICATION COMMANDS");
    console.log("=".repeat(60));
    console.log("\nRun these commands to verify contracts on Etherscan:\n");

    console.log(`npx hardhat verify --network ${network.name} ${factoryAddress} ${deployer.address} ${deployer.address}`);
    console.log("");
    console.log(`npx hardhat verify --network ${network.name} ${sampleTokenAddress} "${sampleTokenParams.name}" "${sampleTokenParams.symbol}" ${sampleTokenParams.initialSupply.toString()} ${deployer.address} "${sampleTokenParams.assetType}" "${sampleTokenParams.assetId}"`);
  }

  console.log("\n✅ Deployment complete!\n");

  return deploymentInfo;
}

// Execute deployment
main()
  .then((info) => {
    console.log("Deployment successful!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
  });
