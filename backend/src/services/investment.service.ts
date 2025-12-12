import { ethers, Contract } from 'ethers';
import { blockchainService } from './blockchain.service';
import pinataService from './pinata.service';
import indexService, { FractionsJson, PostsIndexEntry } from './index.service';
import aiService from './ai.service';
import { config } from '../config/env';

// Contract ABIs for investment
const FRACTION_FACTORY_ABI = [
  'function createFraction(uint256 assetTokenId, string calldata assetName, uint16 fractionBpsToSell, uint256 pricePerTokenWei, uint256 fundingGoalWei, address creator) returns (address fractionToken, address fractionSale)',
  'function getFractionToken(uint256 assetTokenId) view returns (address)',
  'function getFractionSale(uint256 assetTokenId) view returns (address)',
  'function isAssetNameTaken(string calldata assetName) view returns (bool)',
  'function hasFractionToken(uint256 tokenId) view returns (bool)',
  'event FractionCreated(uint256 indexed assetTokenId, address indexed fractionToken, uint256 totalSupply, uint16 fractionBpsToSell)',
  'event FractionSaleCreated(uint256 indexed assetTokenId, address indexed fractionToken, address indexed fractionSale, uint256 saleSupply, uint256 pricePerTokenWei)'
];

const FRACTION_SALE_ABI = [
  'function buy(uint256 amountTokens) payable',
  'function getSaleInfo() view returns (address fractionToken, uint256 assetTokenId, string assetName, uint256 pricePerTokenWei, address seller, uint256 saleSupply, uint256 tokensSold, uint256 totalRaised, bool saleActive, uint256 fundingGoalWei, uint256 remainingTokens)',
  'function getInvestorCount() view returns (uint256)',
  'function getInvestorDetails(address investor) view returns (uint256 tokensBought, uint256 nativeSpent, uint256 purchaseCount)',
  'function calculatePayment(uint256 amountTokens) view returns (uint256)',
  'function isFundingGoalReached() view returns (bool)',
  'function getFundingProgressBps() view returns (uint256)',
  'event FractionsPurchased(address indexed buyer, uint256 amountTokens, uint256 amountNativeWei, bytes32 indexed saleId)'
];

const FRACTION_TOKEN_ABI = [
  'function balanceOf(address account) view returns (uint256)',
  'function totalSupply() view returns (uint256)',
  'function assetTokenId() view returns (uint256)',
  'function assetName() view returns (string)',
  'function TOTAL_SUPPLY() view returns (uint256)'
];

// Types
export interface CreateInvestmentParams {
  ownerWallet: string;
  postCid: string;
  assetName: string;
  fractionBpsToSell: number;
  fundingGoalNativeWei: string;
  pricePerTokenWei: string;
  tokenId?: number;
}

export interface CreateInvestmentResult {
  fractionTokenAddress: string;
  fractionSaleAddress: string;
  fractionsCid: string;
  updatedMetadataCid: string;
  updatedPostsIndexCid: string;
  txHash: string;
}

export interface BuyFractionsParams {
  buyerWallet: string;
  saleAddress: string;
  amountTokens: number;
}

export interface BuyFractionsResult {
  purchaseTxData: {
    to: string;
    value: string;
    data: string;
  };
  valueWei: string;
  estimatedGas: string;
}

export interface SaleInfo {
  fractionTokenAddress: string;
  assetTokenId: number;
  assetName: string;
  pricePerTokenWei: string;
  seller: string;
  saleSupply: string;
  tokensSold: string;
  totalRaised: string;
  saleActive: boolean;
  fundingGoalWei: string;
  remainingTokens: string;
  investorCount: number;
  fundingProgressBps: number;
}

/**
 * Investment Service
 * Handles tokenized investment creation and management
 */
class InvestmentService {
  private provider = blockchainService.getProvider();
  private signer = blockchainService.getSigner();
  
  /**
   * Create investment for an asset
   * Validates uniqueness, creates fraction token and sale, updates Pinata
   */
  async createInvestment(params: CreateInvestmentParams): Promise<CreateInvestmentResult> {
    const {
      ownerWallet,
      postCid,
      assetName,
      fractionBpsToSell,
      fundingGoalNativeWei,
      pricePerTokenWei,
      tokenId
    } = params;
    
    // Validate inputs
    if (!ownerWallet || !postCid || !assetName) {
      throw new Error('Missing required parameters: ownerWallet, postCid, assetName');
    }
    
    if (fractionBpsToSell <= 0 || fractionBpsToSell > 10000) {
      throw new Error('fractionBpsToSell must be between 1 and 10000');
    }
    
    // Step 1: Validate asset exists and get metadata
    let metadata: any;
    try {
      metadata = await pinataService.getContent<any>(postCid);
    } catch (error) {
      throw new Error(`Post ${postCid} not found on Pinata`);
    }
    
    // Step 2: Validate ownership
    const isOwner = metadata.owners?.some(
      (o: any) => o.address.toLowerCase() === ownerWallet.toLowerCase()
    ) || metadata.creator?.toLowerCase() === ownerWallet.toLowerCase();
    
    if (!isOwner) {
      throw new Error('Caller is not an owner of this asset');
    }
    
    // Step 3: Check asset name uniqueness in posts_index.json
    const uniquenessCheck = await indexService.isAssetNameUnique(assetName);
    if (!uniquenessCheck.unique) {
      const error: any = new Error(`Asset name "${assetName}" already exists`);
      error.statusCode = 409;
      error.conflictingPostCid = uniquenessCheck.conflictingPostCid;
      throw error;
    }
    
    // Step 4: Get or determine tokenId
    const assetTokenId = tokenId || metadata.tokenId || await this.getNextTokenId();
    
    // Step 5: Create fraction token and sale on blockchain
    console.log('Creating fraction on blockchain...');
    const { fractionTokenAddress, fractionSaleAddress, txHash } = await this.mintFraction(
      assetTokenId,
      assetName,
      fractionBpsToSell,
      pricePerTokenWei,
      fundingGoalNativeWei,
      ownerWallet
    );
    
    console.log('Fraction created:', { fractionTokenAddress, fractionSaleAddress, txHash });
    
    // Step 6: Pin fractions.json
    const fractionsData: FractionsJson = {
      fractionTokenAddress,
      fractionSaleAddress,
      totalSupply: 1_000_000,
      fractionBpsToSell,
      pricePerTokenWei,
      fundingGoalNativeWei,
      totalRaisedNativeWei: '0',
      investors: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    const { cid: fractionsCid } = await pinataService.saveFractionsJson(postCid, fractionsData);
    console.log('Fractions.json pinned:', fractionsCid);
    
    // Step 7: Update metadata.json with investment info
    const updatedMetadata = {
      ...metadata,
      investmentEnabled: true,
      fractionsCID: fractionsCid,
      fractionTokenAddress,
      fractionSaleAddress,
      assetName,
      updatedAt: new Date().toISOString()
    };
    
    const { cid: updatedMetadataCid } = await pinataService.uploadJson(
      updatedMetadata,
      `metadata_${postCid}_updated`,
      { type: 'post_metadata', postId: postCid }
    );
    console.log('Metadata updated:', updatedMetadataCid);
    
    // Step 8: Update posts_index.json
    const postEntry: PostsIndexEntry = {
      postCid,
      assetName,
      owner: ownerWallet,
      createdAt: metadata.createdAt || new Date().toISOString(),
      investmentEnabled: true,
      fractionTokenAddress,
      fractionSaleAddress,
      tokenId: assetTokenId
    };
    
    const { postsIndexCid } = await indexService.updatePostInIndex(postEntry);
    console.log('Posts index updated:', postsIndexCid);
    
    return {
      fractionTokenAddress,
      fractionSaleAddress,
      fractionsCid,
      updatedMetadataCid,
      updatedPostsIndexCid: postsIndexCid,
      txHash
    };
  }
  
  /**
   * Mint fraction token and create sale contract
   */
  async mintFraction(
    assetTokenId: number,
    assetName: string,
    fractionBpsToSell: number,
    pricePerTokenWei: string,
    fundingGoalWei: string,
    creator: string
  ): Promise<{ fractionTokenAddress: string; fractionSaleAddress: string; txHash: string }> {
    const fractionFactory = new Contract(
      config.contracts.fractionFactory,
      FRACTION_FACTORY_ABI,
      this.signer
    );
    
    try {
      const tx = await fractionFactory.createFraction(
        assetTokenId,
        assetName,
        fractionBpsToSell,
        pricePerTokenWei,
        fundingGoalWei,
        creator
      );
      
      const receipt = await tx.wait();
      console.log('Transaction confirmed:', receipt.hash);
      
      // Get addresses from events or contract
      const fractionTokenAddress = await fractionFactory.getFractionToken(assetTokenId);
      const fractionSaleAddress = await fractionFactory.getFractionSale(assetTokenId);
      
      return {
        fractionTokenAddress,
        fractionSaleAddress,
        txHash: receipt.hash
      };
    } catch (error: any) {
      console.error('Mint fraction error:', error);
      throw new Error(`Failed to create fraction: ${error.message}`);
    }
  }
  
  /**
   * Get purchase transaction data for frontend
   */
  async getPurchaseTransactionData(params: BuyFractionsParams): Promise<BuyFractionsResult> {
    const { buyerWallet, saleAddress, amountTokens } = params;
    
    if (!saleAddress || amountTokens <= 0) {
      throw new Error('Invalid saleAddress or amountTokens');
    }
    
    const saleContract = new Contract(saleAddress, FRACTION_SALE_ABI, this.provider);
    
    // Calculate required payment
    const valueWei = await saleContract.calculatePayment(amountTokens);
    
    // Encode buy function call
    const iface = new ethers.Interface(FRACTION_SALE_ABI);
    const data = iface.encodeFunctionData('buy', [amountTokens]);
    
    // Estimate gas
    let estimatedGas = '200000'; // Default
    try {
      const gasEstimate = await this.provider.estimateGas({
        to: saleAddress,
        from: buyerWallet,
        value: valueWei,
        data
      });
      estimatedGas = gasEstimate.toString();
    } catch (error) {
      console.warn('Gas estimation failed, using default');
    }
    
    return {
      purchaseTxData: {
        to: saleAddress,
        value: valueWei.toString(),
        data
      },
      valueWei: valueWei.toString(),
      estimatedGas
    };
  }
  
  /**
   * Purchase fractions (server-side execution for testing)
   */
  async purchaseFractions(
    saleAddress: string,
    buyerPrivateKey: string,
    amountTokens: number
  ): Promise<{ txHash: string; tokensBought: number; nativeSpent: string }> {
    const buyerWallet = new ethers.Wallet(buyerPrivateKey, this.provider);
    const saleContract = new Contract(saleAddress, FRACTION_SALE_ABI, buyerWallet);
    
    // Calculate required payment
    const valueWei = await saleContract.calculatePayment(amountTokens);
    
    // Execute purchase
    const tx = await saleContract.buy(amountTokens, { value: valueWei });
    const receipt = await tx.wait();
    
    return {
      txHash: receipt.hash,
      tokensBought: amountTokens,
      nativeSpent: valueWei.toString()
    };
  }
  
  /**
   * Get sale info for an asset
   */
  async getSaleInfo(saleAddress: string): Promise<SaleInfo> {
    const saleContract = new Contract(saleAddress, FRACTION_SALE_ABI, this.provider);
    
    const [saleInfo, investorCount, fundingProgressBps] = await Promise.all([
      saleContract.getSaleInfo(),
      saleContract.getInvestorCount(),
      saleContract.getFundingProgressBps()
    ]);
    
    return {
      fractionTokenAddress: saleInfo[0],
      assetTokenId: Number(saleInfo[1]),
      assetName: saleInfo[2],
      pricePerTokenWei: saleInfo[3].toString(),
      seller: saleInfo[4],
      saleSupply: saleInfo[5].toString(),
      tokensSold: saleInfo[6].toString(),
      totalRaised: saleInfo[7].toString(),
      saleActive: saleInfo[8],
      fundingGoalWei: saleInfo[9].toString(),
      remainingTokens: saleInfo[10].toString(),
      investorCount: Number(investorCount),
      fundingProgressBps: Number(fundingProgressBps)
    };
  }
  
  /**
   * Get fractions data from Pinata
   */
  async getFractionsData(postCid: string): Promise<FractionsJson | null> {
    try {
      // Get metadata to find fractionsCID
      const metadata = await pinataService.getContent<any>(postCid);
      
      if (!metadata.fractionsCID) {
        return null;
      }
      
      return await pinataService.getContent<FractionsJson>(metadata.fractionsCID);
    } catch (error) {
      console.error('Error fetching fractions data:', error);
      return null;
    }
  }
  
  /**
   * Record investor purchase in Pinata fractions.json
   * Called by event listener after FractionsPurchased event
   */
  async recordInvestorPurchase(
    postCid: string,
    investor: {
      address: string;
      amountNativeWei: string;
      fractionsBought: number;
      txHash: string;
    }
  ): Promise<{ updatedFractionsCid: string }> {
    // Get current metadata
    const metadata = await pinataService.getContent<any>(postCid);
    
    if (!metadata.fractionsCID) {
      throw new Error('No fractionsCID found in metadata');
    }
    
    // Update fractions with new investor
    const { cid } = await pinataService.addInvestorToFractions(
      metadata.fractionsCID,
      investor
    );
    
    // Update metadata with new fractionsCID
    const updatedMetadata = {
      ...metadata,
      fractionsCID: cid,
      updatedAt: new Date().toISOString()
    };
    
    await pinataService.uploadJson(
      updatedMetadata,
      `metadata_${postCid}_updated`,
      { type: 'post_metadata', postId: postCid }
    );
    
    return { updatedFractionsCid: cid };
  }
  
  /**
   * Get investor info for a specific investor and sale
   */
  async getInvestorInfo(
    saleAddress: string,
    investorAddress: string
  ): Promise<{ tokensBought: string; nativeSpent: string; purchaseCount: number }> {
    const saleContract = new Contract(saleAddress, FRACTION_SALE_ABI, this.provider);
    
    const [tokensBought, nativeSpent, purchaseCount] = await saleContract.getInvestorDetails(investorAddress);
    
    return {
      tokensBought: tokensBought.toString(),
      nativeSpent: nativeSpent.toString(),
      purchaseCount: Number(purchaseCount)
    };
  }
  
  /**
   * Get investor's fraction token balance
   */
  async getInvestorBalance(
    fractionTokenAddress: string,
    investorAddress: string
  ): Promise<{ balance: string; percentOwnership: number }> {
    const tokenContract = new Contract(fractionTokenAddress, FRACTION_TOKEN_ABI, this.provider);
    
    const [balance, totalSupply] = await Promise.all([
      tokenContract.balanceOf(investorAddress),
      tokenContract.TOTAL_SUPPLY()
    ]);
    
    const percentOwnership = Number(balance * BigInt(10000) / totalSupply) / 100;
    
    return {
      balance: balance.toString(),
      percentOwnership
    };
  }
  
  /**
   * Generate AI investment summary for the asset
   */
  async generateInvestmentSummary(
    assetName: string,
    description: string,
    fractionBpsToSell: number,
    fundingGoalNativeWei: string
  ): Promise<{ summary: string; recommendedPrice: string }> {
    const prompt = `Generate a brief investor marketing summary for an IP asset:
    
Asset Name: ${assetName}
Description: ${description}
Fraction for sale: ${fractionBpsToSell / 100}%
Funding Goal: ${ethers.formatEther(fundingGoalNativeWei)} IP tokens

Provide a 2-3 sentence compelling summary for potential investors and suggest a fair price per fraction token in wei.`;
    
    try {
      // Generate simple marketing summary without AI dependency
      const summary = `Invest in ${assetName} and own a piece of this unique IP asset. ${description.slice(0, 100)}... With ${fractionBpsToSell / 100}% available for investment, this is your chance to participate in the future success of this creative work.`;
      return {
        summary,
        recommendedPrice: '1000000000000000' // 0.001 IP as default
      };
    } catch (error) {
      return {
        summary: `Invest in ${assetName} and own a piece of this unique IP asset.`,
        recommendedPrice: '1000000000000000'
      };
    }
  }
  
  /**
   * Get next available token ID
   */
  private async getNextTokenId(): Promise<number> {
    try {
      const totalMinted = await blockchainService.getTotalMinted();
      return totalMinted + 1;
    } catch {
      return Date.now(); // Fallback to timestamp-based ID
    }
  }
  
  /**
   * Deposit revenue to payment splitter (admin/test function)
   */
  async depositRevenueToSplitter(
    tokenId: number,
    amountWei: string
  ): Promise<{ txHash: string }> {
    const tokenInfo = await blockchainService.getTokenInfo(tokenId);
    
    if (!tokenInfo || !tokenInfo.paymentSplitter) {
      throw new Error('No payment splitter found for token');
    }
    
    // Send native token to splitter
    const tx = await this.signer.sendTransaction({
      to: tokenInfo.paymentSplitter,
      value: amountWei
    });
    
    const receipt = await tx.wait();
    
    return { txHash: receipt!.hash };
  }
  
  /**
   * Get blockchain events for investment tracking
   */
  async getInvestmentEvents(
    fromBlock: number,
    toBlock: number | 'latest'
  ): Promise<{
    fractionCreated: any[];
    fractionsPurchased: any[];
  }> {
    const fractionFactory = new Contract(
      config.contracts.fractionFactory,
      FRACTION_FACTORY_ABI,
      this.provider
    );
    
    const [fractionCreatedEvents, fractionSaleCreatedEvents] = await Promise.all([
      fractionFactory.queryFilter(
        fractionFactory.filters.FractionCreated(),
        fromBlock,
        toBlock
      ),
      fractionFactory.queryFilter(
        fractionFactory.filters.FractionSaleCreated(),
        fromBlock,
        toBlock
      )
    ]);
    
    return {
      fractionCreated: fractionCreatedEvents.map(e => {
        const eventLog = e as ethers.EventLog;
        return {
          assetTokenId: eventLog.args?.[0]?.toString() || '',
          fractionToken: eventLog.args?.[1] || '',
          totalSupply: eventLog.args?.[2]?.toString() || '',
          fractionBpsToSell: eventLog.args?.[3]?.toString() || '',
          blockNumber: e.blockNumber,
          txHash: e.transactionHash
        };
      }),
      fractionsPurchased: [] // Would need to query each sale contract
    };
  }
}

export const investmentService = new InvestmentService();
export default investmentService;
