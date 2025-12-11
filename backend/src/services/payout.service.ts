import { blockchainService, TeamMember } from './blockchain.service';
import { ethers } from 'ethers';

// Payout recipient type
export interface PayoutRecipient {
  address: string;
  amount: string;
  type: 'team' | 'investor' | 'remix_parent' | 'platform';
}

// Payout summary
export interface PayoutSummary {
  tokenId: number;
  totalRevenue: string;
  platformFee: string;
  teamPayouts: PayoutRecipient[];
  investorPayouts: PayoutRecipient[];
  remixParentPayouts: PayoutRecipient[];
  timestamp: string;
}

class PayoutService {
  // Distribute revenue for a token
  async distributeRevenue(tokenId: number): Promise<{
    txHash: string;
    summary: PayoutSummary;
  }> {
    // Get token info
    const tokenInfo = await blockchainService.getTokenInfo(tokenId);

    if (!tokenInfo.paymentSplitter || tokenInfo.paymentSplitter === ethers.ZeroAddress) {
      throw new Error('No payment splitter configured for this token');
    }

    // Execute distribution on blockchain
    const result = await blockchainService.distributeRevenue(tokenId);

    // Build payout summary
    const summary: PayoutSummary = {
      tokenId,
      totalRevenue: '0', // Would be fetched from contract
      platformFee: '0',
      teamPayouts: tokenInfo.teamMembers.map((m) => ({
        address: m.wallet,
        amount: '0', // Would be calculated
        type: 'team' as const,
      })),
      investorPayouts: [],
      remixParentPayouts: [],
      timestamp: new Date().toISOString(),
    };

    return {
      txHash: result.txHash,
      summary,
    };
  }

  // Route revenue from remix to parent creators
  async routeRemixRevenue(
    childTokenId: number,
    amount: string
  ): Promise<{
    txHash: string;
    distributions: PayoutRecipient[];
  }> {
    const amountBN = ethers.parseEther(amount);

    // Get remix relationships
    const relations = await blockchainService.getRemixRelations(childTokenId);

    // Execute routing
    const result = await blockchainService.routeRemixRevenue(childTokenId, amountBN);

    // Calculate distributions
    const distributions: PayoutRecipient[] = relations.parents
      .filter((p) => p.active)
      .map((parent) => ({
        address: '', // Would need to get from parent token
        amount: ethers.formatEther((amountBN * BigInt(parent.shareBps)) / BigInt(10000)),
        type: 'remix_parent' as const,
      }));

    return {
      txHash: result.txHash,
      distributions,
    };
  }

  // Calculate payout preview without executing
  async calculatePayoutPreview(
    tokenId: number,
    revenue: string
  ): Promise<PayoutSummary> {
    const revenueBN = ethers.parseEther(revenue);
    const tokenInfo = await blockchainService.getTokenInfo(tokenId);

    // Calculate platform fee
    const platformFee = await blockchainService.getPlatformFee(revenueBN);
    const afterPlatformFee = revenueBN - platformFee;

    // Check if this is a remix
    let remixParentPayouts: PayoutRecipient[] = [];
    let afterRemixShare = afterPlatformFee;

    if (tokenInfo.isRemix) {
      const relations = await blockchainService.getRemixRelations(tokenId);

      for (const parent of relations.parents) {
        if (parent.active) {
          const parentAmount = (afterPlatformFee * BigInt(parent.shareBps)) / BigInt(10000);
          const parentInfo = await blockchainService.getTokenInfo(parent.tokenId);

          remixParentPayouts.push({
            address: parentInfo.creator,
            amount: ethers.formatEther(parentAmount),
            type: 'remix_parent',
          });

          afterRemixShare -= parentAmount;
        }
      }
    }

    // Calculate team payouts
    const teamPayouts: PayoutRecipient[] = tokenInfo.teamMembers.map((m) => ({
      address: m.wallet,
      amount: ethers.formatEther((afterRemixShare * BigInt(m.shareBps)) / BigInt(10000)),
      type: 'team',
    }));

    // Check for fraction token investors
    const investorPayouts: PayoutRecipient[] = [];
    const fractionInfo = await blockchainService.getFractionTokenInfo(tokenId);

    if (fractionInfo && fractionInfo.currentSupply > BigInt(0)) {
      const investorShare = (afterRemixShare * BigInt(fractionInfo.fractionShareBps)) / BigInt(10000);
      investorPayouts.push({
        address: 'fraction_holders',
        amount: ethers.formatEther(investorShare),
        type: 'investor',
      });
    }

    return {
      tokenId,
      totalRevenue: revenue,
      platformFee: ethers.formatEther(platformFee),
      teamPayouts,
      investorPayouts,
      remixParentPayouts,
      timestamp: new Date().toISOString(),
    };
  }

  // Get pending withdrawals for an address
  async getPendingWithdrawals(wallet: string): Promise<{
    tokenId: number;
    amount: string;
  }[]> {
    // This would require iterating through user's tokens
    // and checking pending withdrawals on each payment splitter
    // Implementation would use event indexing or subgraph
    return [];
  }

  // Claim all pending withdrawals for a wallet
  async claimAllPending(wallet: string): Promise<{
    txHashes: string[];
    totalClaimed: string;
  }> {
    const pending = await this.getPendingWithdrawals(wallet);

    if (pending.length === 0) {
      return {
        txHashes: [],
        totalClaimed: '0',
      };
    }

    // Would execute claims on each splitter
    // For now, return empty result
    return {
      txHashes: [],
      totalClaimed: '0',
    };
  }

  // Get revenue history for a token
  async getRevenueHistory(tokenId: number): Promise<{
    totalRevenue: string;
    totalDistributed: string;
    distributions: {
      timestamp: string;
      amount: string;
      txHash: string;
    }[];
  }> {
    // This would require event indexing
    // Return placeholder structure
    return {
      totalRevenue: '0',
      totalDistributed: '0',
      distributions: [],
    };
  }

  // Get earnings summary for a wallet
  async getEarningsSummary(wallet: string): Promise<{
    totalEarned: string;
    pendingClaims: string;
    earningsByType: {
      team: string;
      investment: string;
      remix: string;
    };
  }> {
    // This would require comprehensive indexing
    return {
      totalEarned: '0',
      pendingClaims: '0',
      earningsByType: {
        team: '0',
        investment: '0',
        remix: '0',
      },
    };
  }
}

export const payoutService = new PayoutService();
export default payoutService;
