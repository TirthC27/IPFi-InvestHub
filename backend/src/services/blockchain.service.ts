import { ethers, Contract, Wallet, JsonRpcProvider } from 'ethers';
import { config } from '../config/env';
import { storyConfig, storyHelpers } from '../config/story';

// ABI definitions (simplified for key functions)
const CREW_NFT_ABI = [
  'function mint(address to, string contentCID, string licenseCID, string metadataCID, string tokenURI, tuple(address wallet, uint256 shareBps)[] teamMembers) returns (uint256)',
  'function mintRemix(address to, string contentCID, string licenseCID, string metadataCID, string tokenURI, tuple(address wallet, uint256 shareBps)[] teamMembers, uint256[] parentIds) returns (uint256)',
  'function setStoryIPAssetId(uint256 tokenId, bytes32 ipAssetId)',
  'function setPaymentSplitter(uint256 tokenId, address splitter)',
  'function setFractionToken(uint256 tokenId, address fractionToken)',
  'function getTokenInfo(uint256 tokenId) view returns (address creator, string contentCID, string licenseCID, string metadataCID, bytes32 storyIPAssetId, address paymentSplitter, address fractionToken, bool isRemixToken, uint256[] parents)',
  'function getTeamMembers(uint256 tokenId) view returns (tuple(address wallet, uint256 shareBps)[])',
  'function totalMinted() view returns (uint256)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'event ContentMinted(uint256 indexed tokenId, address indexed creator, string contentCID, string licenseCID, string metadataCID)',
  'event RemixCreated(uint256 indexed tokenId, uint256[] parentTokenIds)',
];

const PAYMENT_SPLITTER_FACTORY_ABI = [
  'function createSplitter(uint256 tokenId, uint256 remixShareBps, address[] teamWallets, uint256[] teamShares) returns (address)',
  'function getSplitter(uint256 tokenId) view returns (address)',
];

const PAYMENT_SPLITTER_ABI = [
  'function addPayee(address wallet, uint256 shareBps, uint8 payeeType)',
  'function distribute()',
  'function claim()',
  'function getPayees() view returns (tuple(address wallet, uint256 shareBps, uint8 payeeType)[])',
  'function getPendingWithdrawal(address wallet) view returns (uint256)',
  'function totalRevenue() view returns (uint256)',
  'event PaymentReceived(address indexed from, uint256 amount)',
  'event PaymentDistributed(address indexed to, uint256 amount, uint8 payeeType)',
];

const FRACTION_FACTORY_ABI = [
  'function createFractionToken(uint256 tokenId, string name, string symbol, address creator, uint256 maxSupply, uint256 pricePerToken, uint256 fractionShareBps) returns (address)',
  'function createFractionTokenWithDefaults(uint256 tokenId, string name, string symbol, address creator, uint256 fractionShareBps) returns (address)',
  'function getFractionToken(uint256 tokenId) view returns (address)',
  'function hasFractionToken(uint256 tokenId) view returns (bool)',
];

const FRACTION_TOKEN_ABI = [
  'function buyTokens(uint256 amount) payable',
  'function claimDividend()',
  'function getClaimableDividend(address holder) view returns (uint256)',
  'function getTokenInfo() view returns (uint256 tokenId, address nftContract, address creator, uint256 maxSupply, uint256 currentSupply, uint256 pricePerToken, uint256 fractionShareBps, bool salesActive, uint256 totalRaised)',
  'function setSalesActive(bool active)',
  'function setPaymentSplitter(address splitter)',
  'function balanceOf(address account) view returns (uint256)',
  'event TokensPurchased(address indexed buyer, uint256 amount, uint256 cost)',
];

const REMIX_LINKER_ABI = [
  'function registerRemix(uint256 childTokenId, uint256 parentTokenId, uint256 parentShareBps)',
  'function registerRemixBatch(uint256 childTokenId, uint256[] parentTokenIds, uint256[] parentSharesBps)',
  'function linkIPAsset(uint256 tokenId, bytes32 ipAssetId)',
  'function routeRevenue(uint256 childTokenId) payable',
  'function getParentRelations(uint256 childTokenId) view returns (tuple(uint256 childTokenId, uint256 parentTokenId, uint256 parentShareBps, bool active, uint256 timestamp)[])',
  'function getChildren(uint256 parentTokenId) view returns (uint256[])',
  'function getTotalParentShare(uint256 childTokenId) view returns (uint256)',
  'function isTokenRemix(uint256 tokenId) view returns (bool)',
  'event RemixRegistered(uint256 indexed childTokenId, uint256 indexed parentTokenId, uint256 parentShareBps, address indexed creator)',
];

const ADMIN_REGISTRY_ABI = [
  'function platformFeeBps() view returns (uint256)',
  'function platformFeeRecipient() view returns (address)',
  'function calculatePlatformFee(uint256 amount) view returns (uint256)',
];

// Team member type
export interface TeamMember {
  wallet: string;
  shareBps: number;
  name?: string;
}

class BlockchainService {
  private provider: JsonRpcProvider;
  private signer: Wallet;
  private contracts: {
    crewNFT: Contract;
    paymentSplitterFactory: Contract;
    fractionFactory: Contract;
    remixLinker: Contract;
    adminRegistry: Contract;
  };

  constructor() {
    this.provider = new JsonRpcProvider(config.blockchain.rpcUrl);
    this.signer = new Wallet(config.blockchain.privateKey, this.provider);

    this.contracts = {
      crewNFT: new Contract(config.contracts.crewNFT, CREW_NFT_ABI, this.signer),
      paymentSplitterFactory: new Contract(
        config.contracts.paymentSplitterFactory,
        PAYMENT_SPLITTER_FACTORY_ABI,
        this.signer
      ),
      fractionFactory: new Contract(
        config.contracts.fractionFactory,
        FRACTION_FACTORY_ABI,
        this.signer
      ),
      remixLinker: new Contract(config.contracts.remixLinker, REMIX_LINKER_ABI, this.signer),
      adminRegistry: new Contract(config.contracts.adminRegistry, ADMIN_REGISTRY_ABI, this.signer),
    };
  }

  // Get provider instance
  getProvider(): JsonRpcProvider {
    return this.provider;
  }

  // Get signer instance
  getSigner(): Wallet {
    return this.signer;
  }

  // Mint new content NFT
  async mintNFT(
    to: string,
    contentCID: string,
    licenseCID: string,
    metadataCID: string,
    tokenURI: string,
    teamMembers: TeamMember[]
  ): Promise<{ tokenId: number; txHash: string }> {
    const formattedTeam = teamMembers.map((m) => ({
      wallet: m.wallet,
      shareBps: m.shareBps,
    }));

    const tx = await this.contracts.crewNFT.mint(
      to,
      contentCID,
      licenseCID,
      metadataCID,
      tokenURI,
      formattedTeam
    );

    const receipt = await tx.wait();

    // Find ContentMinted event
    const mintEvent = receipt.logs.find(
      (log: any) => log.fragment?.name === 'ContentMinted'
    );

    const tokenId = mintEvent ? Number(mintEvent.args[0]) : 0;

    return {
      tokenId,
      txHash: receipt.hash,
    };
  }

  // Mint remix NFT
  async mintRemixNFT(
    to: string,
    contentCID: string,
    licenseCID: string,
    metadataCID: string,
    tokenURI: string,
    teamMembers: TeamMember[],
    parentTokenIds: number[]
  ): Promise<{ tokenId: number; txHash: string }> {
    const formattedTeam = teamMembers.map((m) => ({
      wallet: m.wallet,
      shareBps: m.shareBps,
    }));

    const tx = await this.contracts.crewNFT.mintRemix(
      to,
      contentCID,
      licenseCID,
      metadataCID,
      tokenURI,
      formattedTeam,
      parentTokenIds
    );

    const receipt = await tx.wait();

    const mintEvent = receipt.logs.find(
      (log: any) => log.fragment?.name === 'ContentMinted'
    );

    const tokenId = mintEvent ? Number(mintEvent.args[0]) : 0;

    return {
      tokenId,
      txHash: receipt.hash,
    };
  }

  // Create payment splitter for a token
  async createPaymentSplitter(
    tokenId: number,
    remixShareBps: number,
    teamMembers: TeamMember[]
  ): Promise<{ splitterAddress: string; txHash: string }> {
    const wallets = teamMembers.map((m) => m.wallet);
    const shares = teamMembers.map((m) => m.shareBps);

    const tx = await this.contracts.paymentSplitterFactory.createSplitter(
      tokenId,
      remixShareBps,
      wallets,
      shares
    );

    const receipt = await tx.wait();
    const splitterAddress = await this.contracts.paymentSplitterFactory.getSplitter(tokenId);

    // Update NFT with splitter address
    await this.contracts.crewNFT.setPaymentSplitter(tokenId, splitterAddress);

    return {
      splitterAddress,
      txHash: receipt.hash,
    };
  }

  // Create fraction token for investment
  async createFractionToken(
    tokenId: number,
    name: string,
    symbol: string,
    creator: string,
    maxSupply: bigint,
    pricePerToken: bigint,
    fractionShareBps: number
  ): Promise<{ fractionAddress: string; txHash: string }> {
    const tx = await this.contracts.fractionFactory.createFractionToken(
      tokenId,
      name,
      symbol,
      creator,
      maxSupply,
      pricePerToken,
      fractionShareBps
    );

    const receipt = await tx.wait();
    const fractionAddress = await this.contracts.fractionFactory.getFractionToken(tokenId);

    // Update NFT with fraction token address
    await this.contracts.crewNFT.setFractionToken(tokenId, fractionAddress);

    return {
      fractionAddress,
      txHash: receipt.hash,
    };
  }

  // Register remix relationship
  async registerRemix(
    childTokenId: number,
    parentTokenIds: number[],
    parentSharesBps: number[]
  ): Promise<{ txHash: string }> {
    const tx = await this.contracts.remixLinker.registerRemixBatch(
      childTokenId,
      parentTokenIds,
      parentSharesBps
    );

    const receipt = await tx.wait();

    return {
      txHash: receipt.hash,
    };
  }

  // Link Story Protocol IP Asset
  async linkStoryIPAsset(tokenId: number, ipAssetId: string): Promise<{ txHash: string }> {
    const ipAssetIdBytes = ethers.zeroPadValue(ethers.toBeHex(ipAssetId), 32);

    const tx = await this.contracts.crewNFT.setStoryIPAssetId(tokenId, ipAssetIdBytes);
    const receipt = await tx.wait();

    // Also link in RemixLinker
    await this.contracts.remixLinker.linkIPAsset(tokenId, ipAssetIdBytes);

    return {
      txHash: receipt.hash,
    };
  }

  // Get token info
  async getTokenInfo(tokenId: number): Promise<{
    creator: string;
    contentCID: string;
    licenseCID: string;
    metadataCID: string;
    storyIPAssetId: string;
    paymentSplitter: string;
    fractionToken: string;
    isRemix: boolean;
    parentTokenIds: number[];
    teamMembers: TeamMember[];
  } | null> {
    try {
      // Validate tokenId is a valid number
      if (isNaN(tokenId) || tokenId < 0) {
        console.error('Invalid tokenId:', tokenId);
        return null;
      }
      
      const info = await this.contracts.crewNFT.getTokenInfo(tokenId);
      const teamMembers = await this.contracts.crewNFT.getTeamMembers(tokenId);

      return {
        creator: info[0],
        contentCID: info[1],
        licenseCID: info[2],
        metadataCID: info[3],
        storyIPAssetId: info[4],
        paymentSplitter: info[5],
        fractionToken: info[6],
        isRemix: info[7],
        parentTokenIds: info[8].map((id: bigint) => Number(id)),
        teamMembers: teamMembers.map((m: any) => ({
          wallet: m.wallet,
          shareBps: Number(m.shareBps),
        })),
      };
    } catch (error) {
      console.error('Get token info error:', error);
      return null;
    }
  }

  // Get total minted count
  async getTotalMinted(): Promise<number> {
    const total = await this.contracts.crewNFT.totalMinted();
    return Number(total);
  }

  // Get platform fee
  async getPlatformFee(amount: bigint): Promise<bigint> {
    return await this.contracts.adminRegistry.calculatePlatformFee(amount);
  }

  // Check if token has fraction token
  async hasFractionToken(tokenId: number): Promise<boolean> {
    try {
      if (isNaN(tokenId) || tokenId < 0) return false;
      return await this.contracts.fractionFactory.hasFractionToken(tokenId);
    } catch {
      return false;
    }
  }

  // Get fraction token info
  async getFractionTokenInfo(tokenId: number): Promise<{
    tokenAddress: string;
    maxSupply: bigint;
    currentSupply: bigint;
    pricePerToken: bigint;
    fractionShareBps: number;
    salesActive: boolean;
    totalRaised: bigint;
  } | null> {
    try {
      if (isNaN(tokenId) || tokenId < 0) return null;
      
      const tokenAddress = await this.contracts.fractionFactory.getFractionToken(tokenId);

      if (tokenAddress === ethers.ZeroAddress) {
        return null;
      }

      const fractionToken = new Contract(tokenAddress, FRACTION_TOKEN_ABI, this.signer);
      const info = await fractionToken.getTokenInfo();

      return {
        tokenAddress,
        maxSupply: info[3],
        currentSupply: info[4],
        pricePerToken: info[5],
        fractionShareBps: Number(info[6]),
        salesActive: info[7],
        totalRaised: info[8],
      };
    } catch (error) {
      console.error('Get fraction token info error:', error);
      return null;
    }
  }

  // Buy fraction tokens
  async buyFractionTokens(
    tokenId: number,
    amount: bigint,
    buyer: string
  ): Promise<{ txHash: string }> {
    const tokenAddress = await this.contracts.fractionFactory.getFractionToken(tokenId);
    const fractionToken = new Contract(tokenAddress, FRACTION_TOKEN_ABI, this.signer);

    const info = await fractionToken.getTokenInfo();
    const pricePerToken = info[5];
    const totalCost = pricePerToken * amount;

    const tx = await fractionToken.buyTokens(amount, { value: totalCost });
    const receipt = await tx.wait();

    return {
      txHash: receipt.hash,
    };
  }

  // Distribute revenue from payment splitter
  async distributeRevenue(tokenId: number): Promise<{ txHash: string }> {
    const splitterAddress = await this.contracts.paymentSplitterFactory.getSplitter(tokenId);
    const splitter = new Contract(splitterAddress, PAYMENT_SPLITTER_ABI, this.signer);

    const tx = await splitter.distribute();
    const receipt = await tx.wait();

    return {
      txHash: receipt.hash,
    };
  }

  // Route remix revenue to parents
  async routeRemixRevenue(
    childTokenId: number,
    amount: bigint
  ): Promise<{ txHash: string }> {
    const tx = await this.contracts.remixLinker.routeRevenue(childTokenId, { value: amount });
    const receipt = await tx.wait();

    return {
      txHash: receipt.hash,
    };
  }

  // Get remix relationships
  async getRemixRelations(childTokenId: number): Promise<{
    parents: { tokenId: number; shareBps: number; active: boolean }[];
    totalParentShare: number;
  }> {
    const relations = await this.contracts.remixLinker.getParentRelations(childTokenId);
    const totalShare = await this.contracts.remixLinker.getTotalParentShare(childTokenId);

    return {
      parents: relations.map((r: any) => ({
        tokenId: Number(r.parentTokenId),
        shareBps: Number(r.parentShareBps),
        active: r.active,
      })),
      totalParentShare: Number(totalShare),
    };
  }

  // Listen for contract events using polling (works on public RPCs)
  // Note: On HTTP providers, ethers.js filters don't work reliably
  // This uses a block-based polling approach instead
  private eventPollingInterval: NodeJS.Timeout | null = null;
  private lastProcessedBlock: number = 0;

  setupEventListeners(callbacks: {
    onMint?: (tokenId: number, creator: string, contentCID: string) => void;
    onRemix?: (tokenId: number, parentTokenIds: number[]) => void;
    onPayment?: (splitter: string, from: string, amount: bigint) => void;
    onFractionPurchase?: (tokenAddress: string, buyer: string, amount: bigint) => void;
  }): void {
    // Use block polling instead of filters (works on all RPCs)
    const pollEvents = async () => {
      try {
        const currentBlock = await this.provider.getBlockNumber();
        
        if (this.lastProcessedBlock === 0) {
          // Start from current block on first run
          this.lastProcessedBlock = currentBlock;
          return;
        }

        if (currentBlock <= this.lastProcessedBlock) {
          return; // No new blocks
        }

        const fromBlock = this.lastProcessedBlock + 1;
        const toBlock = currentBlock;

        // Query ContentMinted events
        if (callbacks.onMint) {
          try {
            const mintFilter = this.contracts.crewNFT.filters.ContentMinted();
            const mintLogs = await this.contracts.crewNFT.queryFilter(mintFilter, fromBlock, toBlock);
            for (const log of mintLogs) {
              const args = (log as any).args;
              if (args) {
                callbacks.onMint(Number(args.tokenId), args.creator, args.contentCID);
              }
            }
          } catch (e) {
            // Silently ignore query errors
          }
        }

        // Query RemixCreated events
        if (callbacks.onRemix) {
          try {
            const remixFilter = this.contracts.crewNFT.filters.RemixCreated();
            const remixLogs = await this.contracts.crewNFT.queryFilter(remixFilter, fromBlock, toBlock);
            for (const log of remixLogs) {
              const args = (log as any).args;
              if (args) {
                callbacks.onRemix(
                  Number(args.tokenId),
                  args.parentTokenIds.map((id: bigint) => Number(id))
                );
              }
            }
          } catch (e) {
            // Silently ignore query errors
          }
        }

        this.lastProcessedBlock = toBlock;
      } catch (error) {
        // Silently handle polling errors - don't spam console
      }
    };

    // Poll every 15 seconds (reasonable for testnets)
    this.eventPollingInterval = setInterval(pollEvents, 15000);
    
    // Initial poll
    pollEvents();
  }

  // Remove event listeners
  removeEventListeners(): void {
    if (this.eventPollingInterval) {
      clearInterval(this.eventPollingInterval);
      this.eventPollingInterval = null;
    }
    this.contracts.crewNFT.removeAllListeners();
    this.contracts.remixLinker.removeAllListeners();
  }
}

export const blockchainService = new BlockchainService();
export default blockchainService;
