import { ethers, Contract } from 'ethers';
import { blockchainService } from './blockchain.service';
import pinataService from './pinata.service';
import { config } from '../config/env';

// AssetTokenFactory ABI
const ASSET_TOKEN_FACTORY_ABI = [
  'function nextAssetId() view returns (uint256)',
  'function assetTokens(uint256) view returns (address)',
  'function assetNameToId(string) view returns (uint256)',
  'function assetIdToName(uint256) view returns (string)',
  'function generateSymbol(string memory assetName) pure returns (string)',
  'function createAsset(string calldata assetName, uint256 valuation, address creator) returns (uint256 assetId, address tokenAddress)',
  'function invest(uint256 assetId) payable returns (uint256 tokensReceived)',
  'function getCreatorAssets(address creator) view returns (uint256[])',
  'function getInvestorAssets(address investor) view returns (uint256[])',
  'function getInvestorPortfolio(address investor) view returns (uint256[] assetIds, address[] tokenAddresses, string[] assetNames, uint256[] balances, uint256[] investedAmounts, uint256[] ownershipBps)',
  'function getAssetInfo(uint256 assetId) view returns (address tokenAddress, string assetName, address creator, uint256 totalSupply, uint256 valuation, uint256 pricePerToken, uint256 totalInvested, uint256 investorCount, uint256 availableForSale)',
  'function totalAssets() view returns (uint256)',
  'function isNameAvailable(string calldata name) view returns (bool)',
  'event AssetCreated(uint256 indexed assetId, address indexed tokenAddress, address indexed creator, string assetName, string tokenSymbol, uint256 valuation)',
  'event InvestmentMade(uint256 indexed assetId, address indexed investor, uint256 ipAmount, uint256 tokensReceived)'
];

// AssetToken ABI
const ASSET_TOKEN_ABI = [
  'function TOTAL_SUPPLY() view returns (uint256)',
  'function assetId() view returns (uint256)',
  'function assetName() view returns (string)',
  'function creator() view returns (address)',
  'function assetValuation() view returns (uint256)',
  'function totalInvested() view returns (uint256)',
  'function investorCount() view returns (uint256)',
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address account) view returns (uint256)',
  'function getOwnershipBps(address account) view returns (uint256)',
  'function getInvestorInfo(address investor) view returns (uint256 balance, uint256 invested, uint256 ownershipBps)',
  'function getTokenInfo() view returns (string tokenName, string assetNameValue, address creatorAddr, uint256 totalSupply, uint256 valuation, uint256 pricePerToken, uint256 totalInvestedValue, uint256 investorCountValue, address[] investors, uint256 availableForSale)',
  'function investedAmount(address) view returns (uint256)'
];

export interface AssetCreationParams {
  assetName: string;
  valuation: string; // In ether
  creator: string;
  postCid: string;
  metadata?: {
    title?: string;
    description?: string;
    contentType?: string;
  };
}

export interface AssetCreationResult {
  assetId: number;
  tokenAddress: string;
  tokenSymbol: string;
  tokenName: string;
  totalSupply: string;
  txHash: string;
}

export interface InvestmentParams {
  assetId: number;
  investor: string;
  amountWei: string;
}

export interface InvestmentResult {
  tokensReceived: string;
  ownershipBps: number;
  txHash: string;
}

export interface AssetInfo {
  assetId: number;
  tokenAddress: string;
  assetName: string;
  tokenSymbol: string;
  creator: string;
  totalSupply: string;
  valuation: string;
  pricePerToken: string;
  totalInvested: string;
  investorCount: number;
  availableForSale: string;
}

export interface InvestorPortfolio {
  assetId: number;
  tokenAddress: string;
  assetName: string;
  balance: string;
  balanceFormatted: string;
  investedAmount: string;
  investedFormatted: string;
  ownershipBps: number;
  ownershipPercent: string;
}

/**
 * Asset Service
 * Handles the new simplified 10,000 token per asset system
 */
class AssetService {
  private provider = blockchainService.getProvider();
  private signer = blockchainService.getSigner();
  private factoryAddress = config.contracts.assetTokenFactory || process.env.ASSET_TOKEN_FACTORY_ADDRESS || '';

  private getFactory(): Contract {
    if (!this.factoryAddress) {
      throw new Error('ASSET_TOKEN_FACTORY_ADDRESS not configured');
    }
    return new Contract(this.factoryAddress, ASSET_TOKEN_FACTORY_ABI, this.signer);
  }

  private getAssetToken(address: string): Contract {
    return new Contract(address, ASSET_TOKEN_ABI, this.provider);
  }

  /**
   * Check if factory is configured
   */
  private isFactoryConfigured(): boolean {
    return !!this.factoryAddress && this.factoryAddress !== '';
  }

  /**
   * Check if asset name is available
   */
  async isNameAvailable(name: string): Promise<boolean> {
    if (!this.isFactoryConfigured()) {
      return true; // Factory not deployed, allow name
    }
    try {
      const factory = this.getFactory();
      return await factory.isNameAvailable(name);
    } catch (error) {
      console.error('Error checking name availability:', error);
      return true; // Default to available if error
    }
  }

  /**
   * Generate token symbol from asset name
   */
  async generateSymbol(name: string): Promise<string> {
    if (!this.isFactoryConfigured()) {
      // Fallback: first 4 chars uppercase + -FT
      const prefix = name.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
      return `${prefix}-FT`;
    }
    try {
      const factory = this.getFactory();
      return await factory.generateSymbol(name);
    } catch {
      // Fallback: first 4 chars uppercase + -FT
      const prefix = name.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
      return `${prefix}-FT`;
    }
  }

  /**
   * Create a new asset with 10,000 tokens
   * All tokens minted to creator
   */
  async createAsset(params: AssetCreationParams): Promise<AssetCreationResult> {
    const { assetName, valuation, creator, postCid, metadata } = params;

    // Validate name uniqueness
    const nameAvailable = await this.isNameAvailable(assetName);
    if (!nameAvailable) {
      throw new Error(`Asset name "${assetName}" is already taken`);
    }

    const factory = this.getFactory();
    const valuationWei = ethers.parseEther(valuation);

    console.log(`Creating asset: ${assetName}, valuation: ${valuation} IP, creator: ${creator}`);

    // Create asset on-chain
    const tx = await factory.createAsset(assetName, valuationWei, creator);
    const receipt = await tx.wait();

    // Parse event to get assetId and tokenAddress
    const event = receipt.logs
      .map((log: any) => {
        try {
          return factory.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((e: any) => e?.name === 'AssetCreated');

    if (!event) {
      throw new Error('AssetCreated event not found');
    }

    const assetId = Number(event.args.assetId);
    const tokenAddress = event.args.tokenAddress;
    const tokenSymbol = event.args.tokenSymbol;

    // Get token contract to read full info
    const token = this.getAssetToken(tokenAddress);
    const tokenName = await token.name();
    const totalSupply = await token.TOTAL_SUPPLY();

    // Update Pinata metadata with token info
    if (postCid) {
      try {
        await pinataService.updatePostMetadata(postCid, {
          assetId,
          tokenAddress,
          tokenSymbol,
          tokenName,
          totalSupply: ethers.formatEther(totalSupply),
          investmentEnabled: true,
        });
      } catch (err) {
        console.warn('Failed to update Pinata metadata:', err);
      }
    }

    return {
      assetId,
      tokenAddress,
      tokenSymbol,
      tokenName,
      totalSupply: ethers.formatEther(totalSupply),
      txHash: receipt.hash,
    };
  }

  /**
   * Get transaction data for investment (frontend signs)
   * Returns the tx data for user to sign with their wallet
   */
  getInvestmentTxData(assetId: number): { to: string; data: string } {
    const factory = this.getFactory();
    const data = factory.interface.encodeFunctionData('invest', [assetId]);
    return {
      to: this.factoryAddress,
      data,
    };
  }

  /**
   * Record investment after frontend executes tx
   * This is called after the user signs and broadcasts the tx
   */
  async getInvestmentResult(assetId: number, investor: string, txHash: string): Promise<InvestmentResult> {
    // Get the receipt
    const receipt = await this.provider.getTransactionReceipt(txHash);
    if (!receipt) {
      throw new Error('Transaction not found');
    }

    // Parse event
    const factory = this.getFactory();
    const event = receipt.logs
      .map((log: any) => {
        try {
          return factory.interface.parseLog(log);
        } catch {
          return null;
        }
      })
      .find((e: any) => e?.name === 'InvestmentMade');

    if (!event) {
      throw new Error('InvestmentMade event not found');
    }

    const tokensReceived = event.args.tokensReceived;

    // Get updated ownership
    const tokenAddress = await factory.assetTokens(assetId);
    const token = this.getAssetToken(tokenAddress);
    const ownershipBps = await token.getOwnershipBps(investor);

    return {
      tokensReceived: ethers.formatEther(tokensReceived),
      ownershipBps: Number(ownershipBps),
      txHash,
    };
  }

  /**
   * Get asset info by ID
   */
  async getAssetInfo(assetId: number): Promise<AssetInfo | null> {
    try {
      const factory = this.getFactory();
      const info = await factory.getAssetInfo(assetId);
      const token = this.getAssetToken(info.tokenAddress);
      const symbol = await token.symbol();

      return {
        assetId,
        tokenAddress: info.tokenAddress,
        assetName: info.assetName,
        tokenSymbol: symbol,
        creator: info.creator,
        totalSupply: ethers.formatEther(info.totalSupply),
        valuation: ethers.formatEther(info.valuation),
        pricePerToken: ethers.formatEther(info.pricePerToken),
        totalInvested: ethers.formatEther(info.totalInvested),
        investorCount: Number(info.investorCount),
        availableForSale: ethers.formatEther(info.availableForSale),
      };
    } catch (error) {
      console.error('Error getting asset info:', error);
      return null;
    }
  }

  /**
   * Get asset info by token address
   */
  async getAssetInfoByAddress(tokenAddress: string): Promise<AssetInfo | null> {
    try {
      const token = this.getAssetToken(tokenAddress);
      const [tokenName, assetName, creator, totalSupply, valuation, pricePerToken, totalInvested, investorCount] = 
        await Promise.all([
          token.name(),
          token.assetName(),
          token.creator(),
          token.TOTAL_SUPPLY(),
          token.assetValuation(),
          valuation > 0 ? valuation / totalSupply : BigInt(0),
          token.totalInvested(),
          token.investorCount()
        ]);

      const symbol = await token.symbol();
      const assetId = Number(await token.assetId());
      const creatorBalance = await token.balanceOf(creator);
      const availableForSale = creatorBalance;

      return {
        assetId,
        tokenAddress,
        assetName,
        tokenSymbol: symbol,
        creator,
        totalSupply: ethers.formatEther(totalSupply),
        valuation: ethers.formatEther(valuation),
        pricePerToken: ethers.formatEther(pricePerToken),
        totalInvested: ethers.formatEther(totalInvested),
        investorCount: Number(investorCount),
        availableForSale: ethers.formatEther(availableForSale),
      };
    } catch (error) {
      console.error('Error getting asset info by address:', error);
      return null;
    }
  }

  /**
   * Get all assets created by a wallet
   */
  async getCreatorAssets(creator: string): Promise<AssetInfo[]> {
    if (!this.isFactoryConfigured()) {
      return []; // Factory not deployed yet
    }
    try {
      const factory = this.getFactory();
      const assetIds = await factory.getCreatorAssets(creator);
      const assets: AssetInfo[] = [];

      for (const id of assetIds) {
        const info = await this.getAssetInfo(Number(id));
        if (info) assets.push(info);
      }

      return assets;
    } catch (error) {
      console.error('Error getting creator assets:', error);
      return [];
    }
  }

  /**
   * Get investor's portfolio with all held tokens
   */
  async getInvestorPortfolio(investor: string): Promise<InvestorPortfolio[]> {
    if (!this.isFactoryConfigured()) {
      return []; // Factory not deployed yet
    }
    try {
      const factory = this.getFactory();
      const portfolio = await factory.getInvestorPortfolio(investor);
      
      const result: InvestorPortfolio[] = [];
      for (let i = 0; i < portfolio.assetIds.length; i++) {
        result.push({
          assetId: Number(portfolio.assetIds[i]),
          tokenAddress: portfolio.tokenAddresses[i],
          assetName: portfolio.assetNames[i],
          balance: portfolio.balances[i].toString(),
          balanceFormatted: ethers.formatEther(portfolio.balances[i]),
          investedAmount: portfolio.investedAmounts[i].toString(),
          investedFormatted: ethers.formatEther(portfolio.investedAmounts[i]),
          ownershipBps: Number(portfolio.ownershipBps[i]),
          ownershipPercent: (Number(portfolio.ownershipBps[i]) / 100).toFixed(2),
        });
      }

      return result;
    } catch (error) {
      console.error('Error getting investor portfolio:', error);
      return [];
    }
  }

  /**
   * Get investor info for a specific asset
   */
  async getInvestorInfoForAsset(assetId: number, investor: string): Promise<{
    balance: string;
    invested: string;
    ownershipBps: number;
    ownershipPercent: string;
  } | null> {
    try {
      const factory = this.getFactory();
      const tokenAddress = await factory.assetTokens(assetId);
      const token = this.getAssetToken(tokenAddress);
      
      const [balance, invested, ownershipBps] = await token.getInvestorInfo(investor);

      return {
        balance: ethers.formatEther(balance),
        invested: ethers.formatEther(invested),
        ownershipBps: Number(ownershipBps),
        ownershipPercent: (Number(ownershipBps) / 100).toFixed(2),
      };
    } catch (error) {
      console.error('Error getting investor info:', error);
      return null;
    }
  }

  /**
   * Get total assets count
   */
  async getTotalAssets(): Promise<number> {
    if (!this.isFactoryConfigured()) {
      return 0;
    }
    try {
      const factory = this.getFactory();
      return Number(await factory.totalAssets());
    } catch {
      return 0;
    }
  }

  /**
   * Calculate tokens for investment amount
   * Formula: tokens = (investAmount / valuation) * totalSupply
   */
  calculateTokensForInvestment(
    investAmountWei: bigint,
    valuationWei: bigint,
    totalSupplyWei: bigint
  ): bigint {
    if (valuationWei === BigInt(0)) return BigInt(0);
    return (investAmountWei * totalSupplyWei) / valuationWei;
  }
}

export const assetService = new AssetService();
export default assetService;
