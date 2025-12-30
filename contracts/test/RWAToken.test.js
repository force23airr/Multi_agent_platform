/**
 * RWAToken Contract Tests
 */

const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("RWAToken", function () {
  let RWAToken, RWATokenFactory;
  let factory, token;
  let owner, controller, user1, user2;

  const TOKEN_NAME = "Test Real Estate Token";
  const TOKEN_SYMBOL = "TRET";
  const INITIAL_SUPPLY = ethers.parseEther("1000000"); // 1M tokens
  const ASSET_TYPE = "real_estate";
  const ASSET_ID = "test-property-001";

  beforeEach(async function () {
    // Get signers
    [owner, controller, user1, user2] = await ethers.getSigners();

    // Deploy factory
    RWATokenFactory = await ethers.getContractFactory("RWATokenFactory");
    factory = await RWATokenFactory.deploy(owner.address, owner.address);
    await factory.waitForDeployment();

    // Deploy token via factory
    const tx = await factory.deployToken(
      TOKEN_NAME,
      TOKEN_SYMBOL,
      INITIAL_SUPPLY,
      owner.address,
      ASSET_TYPE,
      ASSET_ID
    );
    await tx.wait();

    // Get token address
    const tokenAddress = await factory.tokenByAssetId(ASSET_ID);
    RWAToken = await ethers.getContractFactory("RWAToken");
    token = RWAToken.attach(tokenAddress);
  });

  describe("Deployment", function () {
    it("Should set correct token name and symbol", async function () {
      expect(await token.name()).to.equal(TOKEN_NAME);
      expect(await token.symbol()).to.equal(TOKEN_SYMBOL);
    });

    it("Should mint initial supply to owner", async function () {
      expect(await token.balanceOf(owner.address)).to.equal(INITIAL_SUPPLY);
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY);
    });

    it("Should set asset metadata correctly", async function () {
      expect(await token.assetType()).to.equal(ASSET_TYPE);
      expect(await token.assetId()).to.equal(ASSET_ID);
    });

    it("Should whitelist owner by default", async function () {
      expect(await token.whitelist(owner.address)).to.be.true;
    });

    it("Should enable transfers by default", async function () {
      expect(await token.transfersEnabled()).to.be.true;
    });

    it("Should grant all roles to owner", async function () {
      const DEFAULT_ADMIN_ROLE = await token.DEFAULT_ADMIN_ROLE();
      const CONTROLLER_ROLE = await token.CONTROLLER_ROLE();
      const ISSUER_ROLE = await token.ISSUER_ROLE();
      const COMPLIANCE_ROLE = await token.COMPLIANCE_ROLE();

      expect(await token.hasRole(DEFAULT_ADMIN_ROLE, owner.address)).to.be.true;
      expect(await token.hasRole(CONTROLLER_ROLE, owner.address)).to.be.true;
      expect(await token.hasRole(ISSUER_ROLE, owner.address)).to.be.true;
      expect(await token.hasRole(COMPLIANCE_ROLE, owner.address)).to.be.true;
    });
  });

  describe("Whitelist", function () {
    it("Should allow owner to whitelist addresses", async function () {
      await token.setWhitelist(user1.address, true);
      expect(await token.whitelist(user1.address)).to.be.true;
    });

    it("Should allow batch whitelisting", async function () {
      await token.setWhitelistBatch(
        [user1.address, user2.address],
        [true, true]
      );
      expect(await token.whitelist(user1.address)).to.be.true;
      expect(await token.whitelist(user2.address)).to.be.true;
    });

    it("Should block transfers from non-whitelisted addresses", async function () {
      // user1 is not whitelisted
      await expect(
        token.connect(user1).transfer(user2.address, ethers.parseEther("100"))
      ).to.be.revertedWith("Sender not whitelisted");
    });

    it("Should block transfers to non-whitelisted addresses", async function () {
      // user2 is not whitelisted
      await expect(
        token.transfer(user2.address, ethers.parseEther("100"))
      ).to.be.revertedWith("Recipient not whitelisted");
    });
  });

  describe("Transfers", function () {
    beforeEach(async function () {
      // Whitelist users
      await token.setWhitelistBatch(
        [user1.address, user2.address],
        [true, true]
      );
    });

    it("Should allow transfers between whitelisted addresses", async function () {
      const amount = ethers.parseEther("1000");

      await token.transfer(user1.address, amount);
      expect(await token.balanceOf(user1.address)).to.equal(amount);

      await token.connect(user1).transfer(user2.address, amount);
      expect(await token.balanceOf(user2.address)).to.equal(amount);
    });

    it("Should track holder count correctly", async function () {
      expect(await token.currentHolders()).to.equal(1); // Only owner

      await token.transfer(user1.address, ethers.parseEther("1000"));
      expect(await token.currentHolders()).to.equal(2);

      await token.transfer(user2.address, ethers.parseEther("1000"));
      expect(await token.currentHolders()).to.equal(3);
    });

    it("Should block transfers when disabled", async function () {
      await token.setTransfersEnabled(false);

      await expect(
        token.transfer(user1.address, ethers.parseEther("100"))
      ).to.be.revertedWith("Transfers disabled");
    });

    it("Should respect lockup periods", async function () {
      const amount = ethers.parseEther("1000");
      await token.transfer(user1.address, amount);

      // Set lockup for 1 hour
      const lockupEnd = Math.floor(Date.now() / 1000) + 3600;
      await token.setLockup(user1.address, lockupEnd);

      await expect(
        token.connect(user1).transfer(user2.address, amount)
      ).to.be.revertedWith("Sender locked");
    });
  });

  describe("Issuance", function () {
    beforeEach(async function () {
      await token.setWhitelist(user1.address, true);
    });

    it("Should allow issuer to mint new tokens", async function () {
      const amount = ethers.parseEther("5000");

      await token.issue(user1.address, amount, "0x");

      expect(await token.balanceOf(user1.address)).to.equal(amount);
      expect(await token.totalSupply()).to.equal(INITIAL_SUPPLY + amount);
    });

    it("Should prevent non-issuers from minting", async function () {
      await expect(
        token.connect(user1).issue(user2.address, ethers.parseEther("100"), "0x")
      ).to.be.reverted;
    });
  });

  describe("Redemption", function () {
    beforeEach(async function () {
      await token.setWhitelist(user1.address, true);
      await token.transfer(user1.address, ethers.parseEther("10000"));
    });

    it("Should allow holders to redeem tokens", async function () {
      const amount = ethers.parseEther("5000");
      const initialSupply = await token.totalSupply();

      await token.connect(user1).redeem(amount, "0x");

      expect(await token.balanceOf(user1.address)).to.equal(
        ethers.parseEther("5000")
      );
      expect(await token.totalSupply()).to.equal(initialSupply - amount);
    });

    it("Should prevent redemption during lockup", async function () {
      const lockupEnd = Math.floor(Date.now() / 1000) + 3600;
      await token.setLockup(user1.address, lockupEnd);

      await expect(
        token.connect(user1).redeem(ethers.parseEther("100"), "0x")
      ).to.be.revertedWith("Tokens locked");
    });
  });

  describe("Controller Functions", function () {
    beforeEach(async function () {
      await token.setWhitelistBatch(
        [user1.address, user2.address],
        [true, true]
      );
      await token.transfer(user1.address, ethers.parseEther("10000"));
    });

    it("Should allow controller to force transfer", async function () {
      const amount = ethers.parseEther("5000");

      await token.controllerTransfer(
        user1.address,
        user2.address,
        amount,
        "0x",
        "0x"
      );

      expect(await token.balanceOf(user2.address)).to.equal(amount);
    });

    it("Should allow controller to force redeem", async function () {
      const amount = ethers.parseEther("5000");
      const initialSupply = await token.totalSupply();

      await token.controllerRedeem(user1.address, amount, "0x", "0x");

      expect(await token.balanceOf(user1.address)).to.equal(
        ethers.parseEther("5000")
      );
      expect(await token.totalSupply()).to.equal(initialSupply - amount);
    });
  });

  describe("Document Management", function () {
    it("Should allow controller to set documents", async function () {
      const docName = ethers.encodeBytes32String("offering");
      const docUri = "ipfs://QmTest123";
      const docHash = ethers.keccak256(ethers.toUtf8Bytes("test document"));

      await token.setDocument(docName, docUri, docHash);

      const [uri, hash, timestamp] = await token.getDocument(docName);
      expect(uri).to.equal(docUri);
      expect(hash).to.equal(docHash);
      expect(timestamp).to.be.gt(0);
    });

    it("Should allow controller to remove documents", async function () {
      const docName = ethers.encodeBytes32String("offering");
      const docUri = "ipfs://QmTest123";
      const docHash = ethers.keccak256(ethers.toUtf8Bytes("test document"));

      await token.setDocument(docName, docUri, docHash);
      await token.removeDocument(docName);

      const [uri, ,] = await token.getDocument(docName);
      expect(uri).to.equal("");
    });
  });

  describe("Pause", function () {
    it("Should allow admin to pause and unpause", async function () {
      await token.pause();
      expect(await token.paused()).to.be.true;

      await token.unpause();
      expect(await token.paused()).to.be.false;
    });

    it("Should block transfers when paused", async function () {
      await token.setWhitelist(user1.address, true);
      await token.pause();

      await expect(
        token.transfer(user1.address, ethers.parseEther("100"))
      ).to.be.reverted;
    });
  });

  describe("canTransfer", function () {
    it("Should return true for valid transfers", async function () {
      await token.setWhitelist(user1.address, true);

      const [isValid, reason] = await token.canTransfer(
        owner.address,
        user1.address,
        ethers.parseEther("100")
      );

      expect(isValid).to.be.true;
      expect(reason).to.equal("");
    });

    it("Should return false with reason for invalid transfers", async function () {
      // user1 not whitelisted
      const [isValid, reason] = await token.canTransfer(
        owner.address,
        user1.address,
        ethers.parseEther("100")
      );

      expect(isValid).to.be.false;
      expect(reason).to.equal("Recipient not whitelisted");
    });
  });
});

describe("RWATokenFactory", function () {
  let RWATokenFactory;
  let factory;
  let owner, user1;

  beforeEach(async function () {
    [owner, user1] = await ethers.getSigners();

    RWATokenFactory = await ethers.getContractFactory("RWATokenFactory");
    factory = await RWATokenFactory.deploy(owner.address, owner.address);
    await factory.waitForDeployment();
  });

  describe("Token Deployment", function () {
    it("Should deploy new tokens", async function () {
      await factory.deployToken(
        "Test Token",
        "TEST",
        ethers.parseEther("1000000"),
        owner.address,
        "real_estate",
        "test-001"
      );

      expect(await factory.getDeployedTokenCount()).to.equal(1);
    });

    it("Should track deployed tokens", async function () {
      await factory.deployToken(
        "Token 1",
        "TK1",
        ethers.parseEther("1000000"),
        owner.address,
        "real_estate",
        "asset-001"
      );

      await factory.deployToken(
        "Token 2",
        "TK2",
        ethers.parseEther("500000"),
        owner.address,
        "art",
        "asset-002"
      );

      expect(await factory.getDeployedTokenCount()).to.equal(2);

      const tokens = await factory.getAllDeployedTokens();
      expect(tokens.length).to.equal(2);
    });

    it("Should prevent duplicate asset IDs", async function () {
      await factory.deployToken(
        "Token 1",
        "TK1",
        ethers.parseEther("1000000"),
        owner.address,
        "real_estate",
        "same-id"
      );

      await expect(
        factory.deployToken(
          "Token 2",
          "TK2",
          ethers.parseEther("500000"),
          owner.address,
          "art",
          "same-id"
        )
      ).to.be.revertedWith("Asset already tokenized");
    });

    it("Should map asset ID to token address", async function () {
      const tx = await factory.deployToken(
        "Test Token",
        "TEST",
        ethers.parseEther("1000000"),
        owner.address,
        "real_estate",
        "unique-id"
      );

      const tokenAddress = await factory.tokenByAssetId("unique-id");
      expect(tokenAddress).to.not.equal(ethers.ZeroAddress);
    });
  });

  describe("Fee Management", function () {
    it("Should allow owner to set deployment fee", async function () {
      await factory.setDeploymentFee(ethers.parseEther("0.1"));
      expect(await factory.deploymentFee()).to.equal(ethers.parseEther("0.1"));
    });

    it("Should require fee payment when set", async function () {
      await factory.setDeploymentFee(ethers.parseEther("0.1"));

      await expect(
        factory.deployToken(
          "Test",
          "TST",
          ethers.parseEther("1000000"),
          owner.address,
          "real_estate",
          "test-fee"
        )
      ).to.be.revertedWith("Insufficient deployment fee");

      // Should work with correct fee
      await factory.deployToken(
        "Test",
        "TST",
        ethers.parseEther("1000000"),
        owner.address,
        "real_estate",
        "test-fee",
        { value: ethers.parseEther("0.1") }
      );
    });
  });
});
