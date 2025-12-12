import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";
import { AdminRegistry, CrewNFT, PaymentSplitterFactory, FractionFactory, RemixLinker } from "../typechain-types";

describe("IPFi Platform", function () {
  let adminRegistry: AdminRegistry;
  let crewNFT: CrewNFT;
  let paymentSplitterFactory: PaymentSplitterFactory;
  let fractionFactory: FractionFactory;
  let remixLinker: RemixLinker;

  let owner: SignerWithAddress;
  let creator: SignerWithAddress;
  let teamMember1: SignerWithAddress;
  let teamMember2: SignerWithAddress;
  let investor: SignerWithAddress;

  const platformFeeBps = 250; // 2.5%

  beforeEach(async function () {
    [owner, creator, teamMember1, teamMember2, investor] = await ethers.getSigners();

    // Deploy AdminRegistry
    const AdminRegistryFactory = await ethers.getContractFactory("AdminRegistry");
    adminRegistry = await AdminRegistryFactory.deploy(owner.address, platformFeeBps);
    await adminRegistry.waitForDeployment();

    // Deploy CrewNFT
    const CrewNFTFactory = await ethers.getContractFactory("CrewNFT");
    crewNFT = await CrewNFTFactory.deploy(await adminRegistry.getAddress());
    await crewNFT.waitForDeployment();

    // Deploy PaymentSplitterFactory
    const PaymentSplitterFactoryContract = await ethers.getContractFactory("PaymentSplitterFactory");
    paymentSplitterFactory = await PaymentSplitterFactoryContract.deploy(await adminRegistry.getAddress());
    await paymentSplitterFactory.waitForDeployment();
    await paymentSplitterFactory.setNFTContract(await crewNFT.getAddress());

    // Deploy FractionFactory
    const FractionFactoryContract = await ethers.getContractFactory("FractionFactory");
    fractionFactory = await FractionFactoryContract.deploy();
    await fractionFactory.waitForDeployment();
    await fractionFactory.setNFTContract(await crewNFT.getAddress());

    // Deploy RemixLinker
    const RemixLinkerContract = await ethers.getContractFactory("RemixLinker");
    remixLinker = await RemixLinkerContract.deploy(await crewNFT.getAddress());
    await remixLinker.waitForDeployment();
  });

  describe("AdminRegistry", function () {
    it("Should set correct initial values", async function () {
      expect(await adminRegistry.platformFeeBps()).to.equal(platformFeeBps);
      expect(await adminRegistry.platformFeeRecipient()).to.equal(owner.address);
    });

    it("Should allow owner to update platform fee", async function () {
      await adminRegistry.setPlatformFee(500);
      expect(await adminRegistry.platformFeeBps()).to.equal(500);
    });

    it("Should calculate platform fee correctly", async function () {
      const amount = ethers.parseEther("1");
      const fee = await adminRegistry.calculatePlatformFee(amount);
      expect(fee).to.equal(ethers.parseEther("0.025")); // 2.5%
    });

    it("Should not allow fee above 10%", async function () {
      await expect(adminRegistry.setPlatformFee(1001)).to.be.revertedWith("Fee too high");
    });
  });

  describe("CrewNFT", function () {
    const contentCID = "QmContentCID123";
    const licenseCID = "QmLicenseCID123";
    const metadataCID = "QmMetadataCID123";
    const tokenURI = "ipfs://QmTokenURI123";

    it("Should mint a new NFT", async function () {
      const teamMembers = [
        { wallet: creator.address, shareBps: 7000 },
        { wallet: teamMember1.address, shareBps: 3000 },
      ];

      await crewNFT.mint(creator.address, contentCID, licenseCID, metadataCID, tokenURI, teamMembers);

      expect(await crewNFT.ownerOf(0)).to.equal(creator.address);
      expect(await crewNFT.contentCIDs(0)).to.equal(contentCID);
      expect(await crewNFT.licenseCIDs(0)).to.equal(licenseCID);
      expect(await crewNFT.metadataCIDs(0)).to.equal(metadataCID);
    });

    it("Should store team members correctly", async function () {
      const teamMembers = [
        { wallet: creator.address, shareBps: 6000 },
        { wallet: teamMember1.address, shareBps: 4000 },
      ];

      await crewNFT.mint(creator.address, contentCID, licenseCID, metadataCID, tokenURI, teamMembers);

      const storedMembers = await crewNFT.getTeamMembers(0);
      expect(storedMembers.length).to.equal(2);
      expect(storedMembers[0].wallet).to.equal(creator.address);
      expect(storedMembers[0].shareBps).to.equal(6000);
    });

    it("Should not allow total shares above 100%", async function () {
      const teamMembers = [
        { wallet: creator.address, shareBps: 8000 },
        { wallet: teamMember1.address, shareBps: 3000 },
      ];

      await expect(
        crewNFT.mint(creator.address, contentCID, licenseCID, metadataCID, tokenURI, teamMembers)
      ).to.be.revertedWith("Total shares exceed 100%");
    });

    it("Should mint a remix NFT with parent references", async function () {
      // Mint original
      const teamMembers = [{ wallet: creator.address, shareBps: 10000 }];
      await crewNFT.mint(creator.address, contentCID, licenseCID, metadataCID, tokenURI, teamMembers);

      // Mint remix
      await crewNFT.mintRemix(
        teamMember1.address,
        "QmRemixContent",
        "QmRemixLicense",
        "QmRemixMetadata",
        "ipfs://QmRemixURI",
        [{ wallet: teamMember1.address, shareBps: 10000 }],
        [0]
      );

      expect(await crewNFT.isRemix(1)).to.be.true;
      const parents = await crewNFT.getParentTokenIds(1);
      expect(parents.length).to.equal(1);
      expect(parents[0]).to.equal(0);
    });
  });

  describe("PaymentSplitterFactory", function () {
    it("Should create a payment splitter", async function () {
      const teamWallets = [creator.address, teamMember1.address];
      const teamShares = [7000, 3000];

      const tx = await paymentSplitterFactory.createSplitter(0, 1500, teamWallets, teamShares);
      await tx.wait();

      const splitterAddress = await paymentSplitterFactory.getSplitter(0);
      expect(splitterAddress).to.not.equal(ethers.ZeroAddress);
    });

    it("Should not create duplicate splitters", async function () {
      const teamWallets = [creator.address];
      const teamShares = [10000];

      await paymentSplitterFactory.createSplitter(0, 1500, teamWallets, teamShares);

      await expect(paymentSplitterFactory.createSplitter(0, 1500, teamWallets, teamShares)).to.be.revertedWith(
        "Splitter already exists"
      );
    });
  });

  describe("FractionFactory", function () {
    it("Should create a fraction token", async function () {
      const tx = await fractionFactory.createFractionToken(
        0,
        "Test Fraction",
        "TFRAC",
        creator.address,
        ethers.parseEther("10000"),
        ethers.parseEther("0.001"),
        2000 // 20%
      );
      await tx.wait();

      const fractionAddress = await fractionFactory.getFractionToken(0);
      expect(fractionAddress).to.not.equal(ethers.ZeroAddress);
    });

    it("Should check if fraction token exists", async function () {
      // Create a fraction token first
      await fractionFactory.createFractionToken(
        1,
        "Check Test Fraction",
        "CTFRAC",
        creator.address,
        ethers.parseEther("10000"),
        ethers.parseEther("0.001"),
        2000
      );
      
      const hasToken = await fractionFactory.hasFractionToken(1);
      expect(hasToken).to.be.true;
    });
  });

  describe("RemixLinker", function () {
    beforeEach(async function () {
      // Mint two original NFTs
      const teamMembers = [{ wallet: creator.address, shareBps: 10000 }];
      await crewNFT.mint(creator.address, "QmContent1", "QmLicense1", "QmMetadata1", "ipfs://uri1", teamMembers);
      await crewNFT.mint(creator.address, "QmContent2", "QmLicense2", "QmMetadata2", "ipfs://uri2", teamMembers);
    });

    it("Should register a remix relationship", async function () {
      await remixLinker.registerRemix(1, 0, 1500);

      expect(await remixLinker.relationshipExists(1, 0)).to.be.true;
      expect(await remixLinker.isTokenRemix(1)).to.be.true;
    });

    it("Should register batch remix relationships", async function () {
      await remixLinker.registerRemixBatch(1, [0], [1500]);

      const children = await remixLinker.getChildren(0);
      expect(children.length).to.equal(1);
      expect(children[0]).to.equal(1);
    });

    it("Should calculate total parent share", async function () {
      // Mint another original
      const teamMembers = [{ wallet: creator.address, shareBps: 10000 }];
      await crewNFT.mint(creator.address, "QmContent3", "QmLicense3", "QmMetadata3", "ipfs://uri3", teamMembers);

      await remixLinker.registerRemix(2, 0, 1000);
      await remixLinker.registerRemix(2, 1, 500);

      const totalShare = await remixLinker.getTotalParentShare(2);
      expect(totalShare).to.equal(1500);
    });

    it("Should not allow remix of self", async function () {
      await expect(remixLinker.registerRemix(0, 0, 1500)).to.be.revertedWith("Cannot remix self");
    });
  });

  describe("Full Integration Flow", function () {
    it("Should complete full minting and investment flow", async function () {
      // 1. Mint NFT
      const teamMembers = [
        { wallet: creator.address, shareBps: 7000 },
        { wallet: teamMember1.address, shareBps: 3000 },
      ];
      await crewNFT.mint(creator.address, "QmContent", "QmLicense", "QmMetadata", "ipfs://uri", teamMembers);

      // 2. Create payment splitter
      await paymentSplitterFactory.createSplitter(0, 1500, [creator.address, teamMember1.address], [7000, 3000]);
      const splitterAddress = await paymentSplitterFactory.getSplitter(0);

      // 3. Create fraction token
      await fractionFactory.createFractionToken(
        0,
        "Content Fraction",
        "CFRAC",
        creator.address,
        ethers.parseEther("10000"),
        ethers.parseEther("0.001"),
        2000
      );
      const fractionAddress = await fractionFactory.getFractionToken(0);

      // 4. Verify everything is set up
      expect(splitterAddress).to.not.equal(ethers.ZeroAddress);
      expect(fractionAddress).to.not.equal(ethers.ZeroAddress);
      expect(await crewNFT.ownerOf(0)).to.equal(creator.address);
    });

    it("Should complete remix flow", async function () {
      // 1. Mint original
      const teamMembers = [{ wallet: creator.address, shareBps: 10000 }];
      await crewNFT.mint(creator.address, "QmOriginal", "QmLicense", "QmMetadata", "ipfs://original", teamMembers);

      // 2. Create splitter for original
      await paymentSplitterFactory.createSplitter(0, 1500, [creator.address], [10000]);

      // 3. Mint remix
      await crewNFT.mintRemix(
        teamMember1.address,
        "QmRemix",
        "QmRemixLicense",
        "QmRemixMetadata",
        "ipfs://remix",
        [{ wallet: teamMember1.address, shareBps: 10000 }],
        [0]
      );

      // 4. Register remix relationship
      await remixLinker.registerRemix(1, 0, 1500);

      // 5. Create splitter for remix
      await paymentSplitterFactory.createSplitter(1, 1500, [teamMember1.address], [10000]);

      // 6. Verify relationships
      expect(await crewNFT.isRemix(1)).to.be.true;
      expect(await remixLinker.isTokenRemix(1)).to.be.true;
    });
  });
});
