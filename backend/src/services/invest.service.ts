import { blockchainService, TeamMember } from './blockchain.service';
import pinataService, { FractionData } from './pinata.service';
import { ethers } from 'ethers';

// Investment details type
export interface InvestmentDetails {
  tokenId: number;
  fractionTokenAddress: string;
  maxSupply: string;
  currentSupply: string;
  pricePerToken: string;
  fractionShareBps: number;
  salesActive: boolean;
  totalRaised: string;
  availableTokens: string;
}

// Investor info type
export interface InvestorInfo {
  wallet: string;
  balance: string;
  percentOwnership: number;
  claimableDividend: string;
}

class InvestService {
  // Create fraction token for a minted NFT
  async createFractionToken(
    tokenId: number,
    title: string,
    creator: string,
    fractionShareBps: number,
    maxSupply?: string,
    pricePerToken?: string
  ): Promise<{
    fractionAddress: string;
    txHash: string;
  }> {
    // Generate token name and symbol
    const name = `${title} Fractions`;
    const symbol = `IPF${tokenId}`;

    // Parse amounts
    const maxSupplyBN = maxSupply
      ? ethers.parseEther(maxSupply)
      : ethers.parseEther('10000');
    const pricePerTokenBN = pricePerToken
      ? ethers.parseEther(pricePerToken)
      : ethers.parseEther('0.001');

    // Create fraction token on blockchain
    const result = await blockchainService.createFractionToken(
      tokenId,
      name,
      symbol,
      creator,
      maxSupplyBN,
      pricePerTokenBN,
      fractionShareBps
    );

    // Save fraction data to Pinata
    await pinataService.saveFractionData(tokenId, {
      fractionTokenAddress: result.fractionAddress,
      totalSupply: maxSupplyBN.toString(),
      pricePerToken: pricePerTokenBN.toString(),
      fractionShareBps,
      holders: [],
    });

    return result;
  }

  // Get investment details for a token
  async getInvestmentDetails(tokenId: number): Promise<InvestmentDetails | null> {
    const info = await blockchainService.getFractionTokenInfo(tokenId);

    if (!info) {
      return null;
    }

    const availableTokens = info.maxSupply - info.currentSupply;

    return {
      tokenId,
      fractionTokenAddress: info.tokenAddress,
      maxSupply: ethers.formatEther(info.maxSupply),
      currentSupply: ethers.formatEther(info.currentSupply),
      pricePerToken: ethers.formatEther(info.pricePerToken),
      fractionShareBps: info.fractionShareBps,
      salesActive: info.salesActive,
      totalRaised: ethers.formatEther(info.totalRaised),
      availableTokens: ethers.formatEther(availableTokens),
    };
  }

  // Buy fraction tokens
  async buyTokens(
    tokenId: number,
    buyer: string,
    amount: string
  ): Promise<{
    txHash: string;
    totalCost: string;
  }> {
    const info = await blockchainService.getFractionTokenInfo(tokenId);

    if (!info) {
      throw new Error('Fraction token not found');
    }

    if (!info.salesActive) {
      throw new Error('Sales are not active');
    }

    const amountBN = ethers.parseEther(amount);
    const totalCost = info.pricePerToken * amountBN / ethers.parseEther('1');

    // Check available tokens
    const available = info.maxSupply - info.currentSupply;
    if (amountBN > available) {
      throw new Error('Not enough tokens available');
    }

    // Execute purchase
    const result = await blockchainService.buyFractionTokens(tokenId, amountBN, buyer);

    // Update fraction data on Pinata (we would need to track holders)
    // This would typically be done via event listener for accuracy

    return {
      txHash: result.txHash,
      totalCost: ethers.formatEther(totalCost),
    };
  }

  // Get investor info for a token holder
  async getInvestorInfo(tokenId: number, wallet: string): Promise<InvestorInfo | null> {
    const info = await blockchainService.getFractionTokenInfo(tokenId);

    if (!info) {
      return null;
    }

    // We would need to call balanceOf and getClaimableDividend on the fraction token
    // For now, return a placeholder structure

    return {
      wallet,
      balance: '0',
      percentOwnership: 0,
      claimableDividend: '0',
    };
  }

  // Calculate expected returns for an investment
  async calculateExpectedReturns(
    tokenId: number,
    investmentAmount: string,
    estimatedMonthlyRevenue: string
  ): Promise<{
    tokensReceived: string;
    percentOwnership: number;
    expectedMonthlyReturn: string;
    expectedAnnualReturn: string;
    roi: number;
  }> {
    const info = await blockchainService.getFractionTokenInfo(tokenId);

    if (!info) {
      throw new Error('Fraction token not found');
    }

    const investmentBN = ethers.parseEther(investmentAmount);
    const tokensReceived = (investmentBN * ethers.parseEther('1')) / info.pricePerToken;
    const percentOwnership = Number(
      (tokensReceived * BigInt(10000)) / info.maxSupply
    ) / 100;

    const monthlyRevenueBN = ethers.parseEther(estimatedMonthlyRevenue);
    const fractionHolderShare = (monthlyRevenueBN * BigInt(info.fractionShareBps)) / BigInt(10000);
    const investorMonthlyReturn = (fractionHolderShare * tokensReceived) / info.maxSupply;
    const investorAnnualReturn = investorMonthlyReturn * BigInt(12);

    const roi = Number(
      (investorAnnualReturn * BigInt(10000)) / investmentBN
    ) / 100;

    return {
      tokensReceived: ethers.formatEther(tokensReceived),
      percentOwnership,
      expectedMonthlyReturn: ethers.formatEther(investorMonthlyReturn),
      expectedAnnualReturn: ethers.formatEther(investorAnnualReturn),
      roi,
    };
  }

  // Get all investments for a wallet
  async getWalletInvestments(wallet: string): Promise<{
    tokenId: number;
    balance: string;
    percentOwnership: number;
    claimableDividend: string;
  }[]> {
    // This would require indexing or event listening to track
    // For now, return empty array - would be populated via event handlers
    return [];
  }

  // Enable/disable sales for a fraction token
  async setSalesActive(tokenId: number, active: boolean): Promise<{ txHash: string }> {
    // This would need owner authentication
    // Implementation would call fractionToken.setSalesActive(active)
    throw new Error('Not implemented - requires owner authentication');
  }
}

export const investService = new InvestService();
export default investService;
