import { blockchainService, TeamMember } from './blockchain.service';
import pinataService, { FractionData } from './pinata.service';
import { ethers } from 'ethers';

// Investment record type (stored in Pinata)
export interface InvestmentRecord {
  id: string;
  tokenId: string;
  postId: string;
  investor: string;
  amount: string;
  amountWei: string;
  txHash?: string;
  timestamp: string;
}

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

  // Record a simple investment (direct IP transfer)
  async recordInvestment(
    tokenId: string | number,
    buyer: string,
    amount: string,
    txHash?: string
  ): Promise<{
    recorded: boolean;
    postId: string;
    investor: string;
    amount: string;
    investmentCid?: string;
  }> {
    try {
      // Find the post by tokenId and update its investment tracking
      console.log(`[Investment] Recording: ${buyer} invested ${amount} IP in token ${tokenId}`);
      
      // Create investment record
      const investmentRecord: InvestmentRecord = {
        id: `inv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        tokenId: String(tokenId),
        postId: String(tokenId),
        investor: buyer,
        amount: amount,
        amountWei: ethers.parseEther(amount).toString(),
        txHash,
        timestamp: new Date().toISOString(),
      };
      
      // Save investment record to Pinata
      const result = await pinataService.uploadJson(
        investmentRecord,
        `investment_${investmentRecord.id}`,
        {
          type: 'investment',
          tokenId: String(tokenId),
          investor: buyer,
        }
      );
      
      return {
        recorded: true,
        postId: String(tokenId),
        investor: buyer,
        amount,
        investmentCid: result.cid,
      };
    } catch (error) {
      console.error('Failed to record investment:', error);
      return {
        recorded: false,
        postId: String(tokenId),
        investor: buyer,
        amount,
      };
    }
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
    tokenId: string;
    postId: string;
    amount: string;
    amountWei: string;
    txHash?: string;
    timestamp: string;
    // Include post data if available
    post?: any;
  }[]> {
    try {
      // Get all investment pins for this wallet
      const result = await pinataService.listPins({
        status: 'pinned',
        metadata: {
          keyvalues: {
            type: { value: 'investment', op: 'eq' },
            investor: { value: wallet.toLowerCase(), op: 'eq' },
          },
        },
      });
      
      const investments: any[] = [];
      
      for (const pin of result.rows) {
        try {
          const investmentData = await pinataService.getContent<InvestmentRecord>(pin.ipfs_pin_hash);
          
          // Try to get post data
          let postData = null;
          try {
            const postsResult = await pinataService.listPins({
              status: 'pinned',
              metadata: {
                keyvalues: {
                  type: { value: 'post_metadata', op: 'eq' },
                },
              },
            });
            
            for (const postPin of postsResult.rows) {
              const post = await pinataService.getContent<any>(postPin.ipfs_pin_hash);
              if (post.tokenId === investmentData.tokenId || post.id === investmentData.postId) {
                postData = {
                  ...post,
                  fileCid: post.contentCID,
                  metadataCid: postPin.ipfs_pin_hash,
                };
                break;
              }
            }
          } catch (err) {
            console.log('Could not fetch post data for investment:', err);
          }
          
          investments.push({
            tokenId: investmentData.tokenId,
            postId: investmentData.postId,
            amount: investmentData.amount,
            amountWei: investmentData.amountWei,
            txHash: investmentData.txHash,
            timestamp: investmentData.timestamp,
            post: postData,
          });
        } catch (err) {
          console.error('Error fetching investment data:', err);
        }
      }
      
      // Sort by timestamp descending
      investments.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      
      return investments;
    } catch (error) {
      console.error('Failed to get wallet investments:', error);
      return [];
    }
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
