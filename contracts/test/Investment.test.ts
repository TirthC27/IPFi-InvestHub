import { expect } from "chai";
import { ethers } from "hardhat";
import { SignerWithAddress } from "@nomicfoundation/hardhat-ethers/signers";

describe("IPFi Investment System", function () {
  let fractionFactory: any;
  let owner: SignerWithAddress;
  let creator: SignerWithAddress;
  let investor1: SignerWithAddress;
  let investor2: SignerWithAddress;
  let platformFeeRecipient: SignerWithAddress;

  const TOTAL_SUPPLY = 1_000_000n;
  const ASSET_NAME = "TestMovie2025";
  const FRACTION_BPS = 2000; // 20% as uint16
  const PRICE_PER_TOKEN = ethers.parseEther("0.000001"); // 0.000001 ETH
  const FUNDING_GOAL = ethers.parseEther("1"); // 1 ETH
  const ASSET_TOKEN_ID = 1;

  beforeEach(async function () {
    [owner, creator, investor1, investor2, platformFeeRecipient] = await ethers.getSigners();

    // Deploy FractionFactory
    const FractionFactory = await ethers.getContractFactory("FractionFactory");
    fractionFactory = await FractionFactory.deploy();
    await fractionFactory.waitForDeployment();
  });

  describe("FractionFactory", function () {
    it("should create fraction token with correct total supply", async function () {
      const tx = await fractionFactory.createFraction(
        ASSET_TOKEN_ID,
        ASSET_NAME,
        FRACTION_BPS,
        PRICE_PER_TOKEN,
        FUNDING_GOAL,
        creator.address
      );
      
      await tx.wait();

      const fractionTokenAddress = await fractionFactory.getFractionToken(ASSET_TOKEN_ID);
      expect(fractionTokenAddress).to.not.equal(ethers.ZeroAddress);

      const fractionToken = await ethers.getContractAt("FractionToken", fractionTokenAddress);
      const totalSupply = await fractionToken.totalSupply();
      expect(totalSupply).to.equal(TOTAL_SUPPLY);
    });

    it("should create fraction sale with correct parameters", async function () {
      await fractionFactory.createFraction(
        ASSET_TOKEN_ID,
        ASSET_NAME,
        FRACTION_BPS,
        PRICE_PER_TOKEN,
        FUNDING_GOAL,
        creator.address
      );

      const fractionSaleAddress = await fractionFactory.getFractionSale(ASSET_TOKEN_ID);
      expect(fractionSaleAddress).to.not.equal(ethers.ZeroAddress);

      const fractionSale = await ethers.getContractAt("FractionSale", fractionSaleAddress);
      const saleInfo = await fractionSale.getSaleInfo();
      
      expect(saleInfo._pricePerTokenWei).to.equal(PRICE_PER_TOKEN);
      expect(saleInfo._seller).to.equal(creator.address);
      expect(saleInfo._saleSupply).to.equal(TOTAL_SUPPLY * BigInt(FRACTION_BPS) / 10000n);
    });

    it("should prevent duplicate asset names", async function () {
      await fractionFactory.createFraction(
        ASSET_TOKEN_ID,
        ASSET_NAME,
        FRACTION_BPS,
        PRICE_PER_TOKEN,
        FUNDING_GOAL,
        creator.address
      );

      await expect(
        fractionFactory.createFraction(
          2, // Different token ID
          ASSET_NAME, // Same name
          FRACTION_BPS,
          PRICE_PER_TOKEN,
          FUNDING_GOAL,
          creator.address
        )
      ).to.be.revertedWith("Asset name already exists");
    });

    it("should prevent fraction percentage over 100%", async function () {
      await expect(
        fractionFactory.createFraction(
          ASSET_TOKEN_ID,
          ASSET_NAME,
          10001, // Over 100%
          PRICE_PER_TOKEN,
          FUNDING_GOAL,
          creator.address
        )
      ).to.be.revertedWith("Invalid fraction percentage");
    });

    it("should emit FractionCreated event", async function () {
      await expect(
        fractionFactory.createFraction(
          ASSET_TOKEN_ID,
          ASSET_NAME,
          FRACTION_BPS,
          PRICE_PER_TOKEN,
          FUNDING_GOAL,
          creator.address
        )
      ).to.emit(fractionFactory, "FractionCreated");
    });

    it("should emit FractionSaleCreated event", async function () {
      await expect(
        fractionFactory.createFraction(
          ASSET_TOKEN_ID,
          ASSET_NAME,
          FRACTION_BPS,
          PRICE_PER_TOKEN,
          FUNDING_GOAL,
          creator.address
        )
      ).to.emit(fractionFactory, "FractionSaleCreated");
    });
  });

  describe("FractionSale", function () {
    let fractionSale: any;
    let fractionToken: any;

    beforeEach(async function () {
      await fractionFactory.createFraction(
        ASSET_TOKEN_ID,
        ASSET_NAME,
        FRACTION_BPS,
        PRICE_PER_TOKEN,
        FUNDING_GOAL,
        creator.address
      );

      const fractionTokenAddress = await fractionFactory.getFractionToken(ASSET_TOKEN_ID);
      const fractionSaleAddress = await fractionFactory.getFractionSale(ASSET_TOKEN_ID);
      
      fractionToken = await ethers.getContractAt("FractionToken", fractionTokenAddress);
      fractionSale = await ethers.getContractAt("FractionSale", fractionSaleAddress);

      // Creator approves and transfers tokens to sale contract
      await fractionToken.connect(creator).transfer(
        fractionSaleAddress,
        TOTAL_SUPPLY * BigInt(FRACTION_BPS) / 10000n
      );
    });

    it("should allow buying fraction tokens", async function () {
      const tokensToBuy = 1000n;
      const requiredPayment = PRICE_PER_TOKEN * tokensToBuy;

      await fractionSale.connect(investor1).buy(tokensToBuy, { value: requiredPayment });

      const balance = await fractionToken.balanceOf(investor1.address);
      expect(balance).to.equal(tokensToBuy);
    });

    it("should track investor purchases correctly", async function () {
      const tokensToBuy = 5000n;
      const requiredPayment = PRICE_PER_TOKEN * tokensToBuy;

      await fractionSale.connect(investor1).buy(tokensToBuy, { value: requiredPayment });

      const [bought, spent, count] = await fractionSale.getInvestorDetails(investor1.address);
      expect(bought).to.equal(tokensToBuy);
      expect(spent).to.equal(requiredPayment);
      expect(count).to.equal(1n);
    });

    it("should emit FractionsPurchased event", async function () {
      const tokensToBuy = 1000n;
      const requiredPayment = PRICE_PER_TOKEN * tokensToBuy;

      await expect(
        fractionSale.connect(investor1).buy(tokensToBuy, { value: requiredPayment })
      ).to.emit(fractionSale, "FractionsPurchased");
    });

    it("should prevent insufficient payment", async function () {
      const tokensToBuy = 1000n;
      const insufficientPayment = PRICE_PER_TOKEN * tokensToBuy / 2n;

      await expect(
        fractionSale.connect(investor1).buy(tokensToBuy, { value: insufficientPayment })
      ).to.be.revertedWith("Insufficient payment");
    });

    it("should prevent overselling", async function () {
      const saleSupply = TOTAL_SUPPLY * BigInt(FRACTION_BPS) / 10000n;
      const tokensToBuy = saleSupply + 1n;
      const payment = PRICE_PER_TOKEN * tokensToBuy;

      await expect(
        fractionSale.connect(investor1).buy(tokensToBuy, { value: payment })
      ).to.be.revertedWith("Exceeds sale supply");
    });

    it("should refund excess payment", async function () {
      const tokensToBuy = 1000n;
      const requiredPayment = PRICE_PER_TOKEN * tokensToBuy;
      const excessPayment = requiredPayment * 2n;

      const balanceBefore = await ethers.provider.getBalance(investor1.address);
      
      const tx = await fractionSale.connect(investor1).buy(tokensToBuy, { value: excessPayment });
      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed * receipt!.gasPrice;
      
      const balanceAfter = await ethers.provider.getBalance(investor1.address);
      
      // Balance should be reduced by required payment + gas, not excess
      expect(balanceBefore - balanceAfter - gasUsed).to.be.closeTo(requiredPayment, ethers.parseEther("0.001"));
    });

    it("should update total raised correctly", async function () {
      const tokensToBuy = 10000n;
      const payment = PRICE_PER_TOKEN * tokensToBuy;

      await fractionSale.connect(investor1).buy(tokensToBuy, { value: payment });

      const saleInfo = await fractionSale.getSaleInfo();
      expect(saleInfo._totalRaised).to.equal(payment);
    });

    it("should track funding progress", async function () {
      const saleSupply = TOTAL_SUPPLY * BigInt(FRACTION_BPS) / 10000n;
      const halfSupply = saleSupply / 2n;
      const payment = PRICE_PER_TOKEN * halfSupply;

      await fractionSale.connect(investor1).buy(halfSupply, { value: payment });

      const progress = await fractionSale.getFundingProgressBps();
      // Progress depends on funding goal vs tokens sold
      expect(progress).to.be.greaterThan(0n);
    });

    it("should allow multiple investors", async function () {
      const tokens1 = 5000n;
      const tokens2 = 3000n;

      await fractionSale.connect(investor1).buy(tokens1, { value: PRICE_PER_TOKEN * tokens1 });
      await fractionSale.connect(investor2).buy(tokens2, { value: PRICE_PER_TOKEN * tokens2 });

      const investorCount = await fractionSale.getInvestorCount();
      expect(investorCount).to.equal(2n);

      const balance1 = await fractionToken.balanceOf(investor1.address);
      const balance2 = await fractionToken.balanceOf(investor2.address);
      expect(balance1).to.equal(tokens1);
      expect(balance2).to.equal(tokens2);
    });

    it("should prevent buying when sale is paused", async function () {
      // creator is the owner of the sale contract
      await fractionSale.connect(creator).setSaleActive(false);

      await expect(
        fractionSale.connect(investor1).buy(1000n, { value: PRICE_PER_TOKEN * 1000n })
      ).to.be.revertedWith("Sale not active");
    });
  });

  describe("FractionToken", function () {
    let fractionToken: any;

    beforeEach(async function () {
      await fractionFactory.createFraction(
        ASSET_TOKEN_ID,
        ASSET_NAME,
        FRACTION_BPS,
        PRICE_PER_TOKEN,
        FUNDING_GOAL,
        creator.address
      );

      const fractionTokenAddress = await fractionFactory.getFractionToken(ASSET_TOKEN_ID);
      fractionToken = await ethers.getContractAt("FractionToken", fractionTokenAddress);
    });

    it("should have correct asset info", async function () {
      const [assetTokenId, assetName] = await fractionToken.getAssetInfo();
      expect(assetTokenId).to.equal(ASSET_TOKEN_ID);
      expect(assetName).to.equal(ASSET_NAME);
    });

    it("should mint total supply to creator", async function () {
      const balance = await fractionToken.balanceOf(creator.address);
      expect(balance).to.equal(TOTAL_SUPPLY);
    });

    it("should allow transfers between holders", async function () {
      const transferAmount = 10000n;
      
      await fractionToken.connect(creator).transfer(investor1.address, transferAmount);
      
      const balance = await fractionToken.balanceOf(investor1.address);
      expect(balance).to.equal(transferAmount);
    });

    it("should receive and distribute dividends", async function () {
      // Transfer some tokens to investor
      await fractionToken.connect(creator).transfer(investor1.address, TOTAL_SUPPLY / 2n);

      // Send dividends to token contract
      const dividendAmount = ethers.parseEther("1");
      await fractionToken.receiveDividend({ value: dividendAmount });

      // Check claimable amount
      const claimable = await fractionToken.getClaimableDividend(investor1.address);
      expect(claimable).to.be.closeTo(dividendAmount / 2n, ethers.parseEther("0.001"));
    });

    it("should emit RevenueReceived event", async function () {
      const dividendAmount = ethers.parseEther("1");
      
      await expect(
        fractionToken.receiveDividend({ value: dividendAmount })
      ).to.emit(fractionToken, "RevenueReceived")
        .withArgs(ASSET_TOKEN_ID, owner.address, dividendAmount);
    });
  });

  describe("Revenue Distribution", function () {
    let fractionToken: any;
    let fractionSale: any;

    beforeEach(async function () {
      await fractionFactory.createFraction(
        ASSET_TOKEN_ID,
        ASSET_NAME,
        FRACTION_BPS,
        PRICE_PER_TOKEN,
        FUNDING_GOAL,
        creator.address
      );

      const fractionTokenAddress = await fractionFactory.getFractionToken(ASSET_TOKEN_ID);
      const fractionSaleAddress = await fractionFactory.getFractionSale(ASSET_TOKEN_ID);
      
      fractionToken = await ethers.getContractAt("FractionToken", fractionTokenAddress);
      fractionSale = await ethers.getContractAt("FractionSale", fractionSaleAddress);

      // Setup: creator transfers tokens to sale, investors buy
      await fractionToken.connect(creator).transfer(
        fractionSaleAddress,
        TOTAL_SUPPLY * BigInt(FRACTION_BPS) / 10000n
      );

      // Investor buys tokens
      const tokensToBuy = 50000n;
      await fractionSale.connect(investor1).buy(tokensToBuy, { 
        value: PRICE_PER_TOKEN * tokensToBuy 
      });
    });

    it("should distribute revenue proportionally to token holders", async function () {
      const revenue = ethers.parseEther("10");
      
      // Get token balances
      const creatorBalance = await fractionToken.balanceOf(creator.address);
      const investorBalance = await fractionToken.balanceOf(investor1.address);
      const totalSupply = await fractionToken.totalSupply();

      // Send revenue to token contract
      await fractionToken.receiveDividend({ value: revenue });

      // Check claimable amounts
      const creatorClaimable = await fractionToken.getClaimableDividend(creator.address);
      const investorClaimable = await fractionToken.getClaimableDividend(investor1.address);

      // Verify proportional distribution
      const expectedCreatorShare = revenue * creatorBalance / totalSupply;
      const expectedInvestorShare = revenue * investorBalance / totalSupply;

      expect(creatorClaimable).to.be.closeTo(expectedCreatorShare, ethers.parseEther("0.001"));
      expect(investorClaimable).to.be.closeTo(expectedInvestorShare, ethers.parseEther("0.001"));
    });

    it("should allow claiming dividends", async function () {
      // Send revenue
      const revenue = ethers.parseEther("5");
      await fractionToken.receiveDividend({ value: revenue });

      // Check investor can claim
      const claimable = await fractionToken.getClaimableDividend(investor1.address);
      expect(claimable).to.be.greaterThan(0n);

      // Claim and verify balance change
      const balanceBefore = await ethers.provider.getBalance(investor1.address);
      const tx = await fractionToken.connect(investor1).claimDividend();
      const receipt = await tx.wait();
      const gasUsed = receipt!.gasUsed * receipt!.gasPrice;
      const balanceAfter = await ethers.provider.getBalance(investor1.address);

      expect(balanceAfter - balanceBefore + gasUsed).to.be.closeTo(claimable, ethers.parseEther("0.001"));
    });

    it("should emit ClaimReleased event on dividend claim", async function () {
      // Send revenue
      const revenue = ethers.parseEther("2");
      await fractionToken.receiveDividend({ value: revenue });

      await expect(
        fractionToken.connect(investor1).claimDividend()
      ).to.emit(fractionToken, "ClaimReleased");
    });
  });

  describe("Integration: Full Investment Lifecycle", function () {
    it("should complete full investment flow", async function () {
      // 1. Create fraction
      await fractionFactory.createFraction(
        ASSET_TOKEN_ID,
        ASSET_NAME,
        FRACTION_BPS,
        PRICE_PER_TOKEN,
        FUNDING_GOAL,
        creator.address
      );

      const fractionTokenAddress = await fractionFactory.getFractionToken(ASSET_TOKEN_ID);
      const fractionSaleAddress = await fractionFactory.getFractionSale(ASSET_TOKEN_ID);
      
      const fractionToken = await ethers.getContractAt("FractionToken", fractionTokenAddress);
      const fractionSale = await ethers.getContractAt("FractionSale", fractionSaleAddress);

      // 2. Creator transfers tokens to sale
      const saleSupply = TOTAL_SUPPLY * BigInt(FRACTION_BPS) / 10000n;
      await fractionToken.connect(creator).transfer(fractionSaleAddress, saleSupply);

      // 3. Multiple investors buy tokens
      const tokens1 = 50000n;
      const tokens2 = 30000n;
      
      await fractionSale.connect(investor1).buy(tokens1, { value: PRICE_PER_TOKEN * tokens1 });
      await fractionSale.connect(investor2).buy(tokens2, { value: PRICE_PER_TOKEN * tokens2 });

      // Verify holdings
      expect(await fractionToken.balanceOf(investor1.address)).to.equal(tokens1);
      expect(await fractionToken.balanceOf(investor2.address)).to.equal(tokens2);

      // 4. Simulate revenue from asset
      const revenue = ethers.parseEther("10");
      await fractionToken.receiveDividend({ value: revenue });

      // 5. Investors claim dividends
      const investor1Claimable = await fractionToken.getClaimableDividend(investor1.address);
      const investor2Claimable = await fractionToken.getClaimableDividend(investor2.address);

      expect(investor1Claimable).to.be.greaterThan(0n);
      expect(investor2Claimable).to.be.greaterThan(0n);

      // Proportional check
      const ratio = investor1Claimable * 1000n / investor2Claimable;
      const expectedRatio = tokens1 * 1000n / tokens2;
      expect(ratio).to.be.closeTo(expectedRatio, 10n);

      // 6. Claim dividends
      await fractionToken.connect(investor1).claimDividend();
      await fractionToken.connect(investor2).claimDividend();

      // Verify claims are cleared
      expect(await fractionToken.getClaimableDividend(investor1.address)).to.equal(0n);
      expect(await fractionToken.getClaimableDividend(investor2.address)).to.equal(0n);
    });
  });
});
