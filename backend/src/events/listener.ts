import blockchainService from '../services/blockchain.service';
import pinataService from '../services/pinata.service';
import indexService from '../services/index.service';
import investmentService from '../services/investment.service';
import { ethers, Contract } from 'ethers';
import { config } from '../config/env';

// Last processed block for resync
let lastProcessedBlock = 0;

// FractionSale ABI for event listening
const FRACTION_SALE_ABI = [
  'event FractionsPurchased(address indexed buyer, uint256 amountTokens, uint256 amountNativeWei, bytes32 indexed saleId)'
];

// FractionFactory ABI for event listening
const FRACTION_FACTORY_ABI = [
  'event FractionCreated(uint256 indexed assetTokenId, address indexed fractionToken, uint256 totalSupply, uint16 fractionBpsToSell)',
  'event FractionSaleCreated(uint256 indexed assetTokenId, address indexed fractionToken, address indexed fractionSale, uint256 saleSupply, uint256 pricePerTokenWei)'
];

// PaymentSplitter ABI for events
const PAYMENT_SPLITTER_ABI = [
  'event PaymentReceived(address indexed from, uint256 amount)',
  'event RevenueReceived(uint256 indexed tokenId, address indexed from, uint256 amount)',
  'event PaymentReleased(uint256 indexed tokenId, address indexed recipient, uint256 amount)'
];

// Setup blockchain event listeners
export function setupEventListeners(): void {
  const provider = blockchainService.getProvider();
  
  // Setup basic NFT event listeners
  blockchainService.setupEventListeners({
    onMint: async (tokenId, creator, contentCID) => {
      console.log(`[Event] New content minted: Token #${tokenId} by ${creator}`);

      try {
        // Update posts index when new content is minted
        await pinataService.updatePostsIndex({
          id: `token_${tokenId}`,
          cid: contentCID,
          tokenId,
          creator,
        });
        console.log(`[Event] Posts index updated for token #${tokenId}`);
      } catch (error) {
        console.error(`[Event] Failed to update posts index:`, error);
      }
    },

    onRemix: async (tokenId, parentTokenIds) => {
      console.log(`[Event] New remix created: Token #${tokenId} from parents [${parentTokenIds.join(', ')}]`);

      try {
        console.log(`[Event] Remix registered for token #${tokenId}`);
      } catch (error) {
        console.error(`[Event] Failed to process remix event:`, error);
      }
    },

    onPayment: async (splitter, from, amount) => {
      console.log(`[Event] Payment received: ${amount.toString()} wei to ${splitter} from ${from}`);
    },

    onFractionPurchase: async (tokenAddress, buyer, amount) => {
      console.log(`[Event] Fractions purchased: ${amount.toString()} tokens at ${tokenAddress} by ${buyer}`);
    },
  });
  
  // Setup FractionFactory event listener
  setupFractionFactoryListener(provider);
  
  // Setup periodic block polling for sale events
  startBlockPolling(provider);
  
  // Resync recent blocks on startup
  resyncRecentBlocks(provider);
}

// Setup FractionFactory event listener
function setupFractionFactoryListener(provider: ethers.JsonRpcProvider): void {
  try {
    const fractionFactory = new Contract(
      config.contracts.fractionFactory,
      FRACTION_FACTORY_ABI,
      provider
    );
    
    fractionFactory.on('FractionCreated', async (assetTokenId, fractionToken, totalSupply, fractionBpsToSell, event) => {
      console.log(`[Event] FractionCreated: Asset #${assetTokenId}, Token: ${fractionToken}`);
      
      try {
        // Log event details
        console.log({
          assetTokenId: assetTokenId.toString(),
          fractionToken,
          totalSupply: totalSupply.toString(),
          fractionBpsToSell: fractionBpsToSell.toString(),
          txHash: event.log?.transactionHash
        });
      } catch (error) {
        console.error('[Event] Error processing FractionCreated:', error);
      }
    });
    
    fractionFactory.on('FractionSaleCreated', async (assetTokenId, fractionToken, fractionSale, saleSupply, pricePerTokenWei, event) => {
      console.log(`[Event] FractionSaleCreated: Asset #${assetTokenId}, Sale: ${fractionSale}`);
      
      // Setup listener for this sale contract
      setupSaleContractListener(provider, fractionSale, assetTokenId.toString());
    });
    
    console.log('[Event] FractionFactory listener setup complete');
  } catch (error) {
    console.error('[Event] Failed to setup FractionFactory listener:', error);
  }
}

// Setup listener for a specific FractionSale contract
function setupSaleContractListener(
  provider: ethers.JsonRpcProvider,
  saleAddress: string,
  assetTokenId: string
): void {
  try {
    const saleContract = new Contract(saleAddress, FRACTION_SALE_ABI, provider);
    
    saleContract.on('FractionsPurchased', async (buyer, amountTokens, amountNativeWei, saleId, event) => {
      console.log(`[Event] FractionsPurchased: ${amountTokens} tokens by ${buyer}`);
      
      try {
        const txHash = event.log?.transactionHash || '';
        
        // Find the post associated with this sale
        const postsIndex = await indexService.getPostsIndex();
        const post = postsIndex.posts.find(
          p => p.fractionSaleAddress?.toLowerCase() === saleAddress.toLowerCase()
        );
        
        if (post) {
          // Record investor in Pinata fractions.json
          await investmentService.recordInvestorPurchase(post.postCid, {
            address: buyer,
            amountNativeWei: amountNativeWei.toString(),
            fractionsBought: Number(amountTokens),
            txHash
          });
          
          console.log(`[Event] Investor recorded for post ${post.postCid}: ${buyer}`);
        }
      } catch (error) {
        console.error('[Event] Error recording investor:', error);
      }
    });
    
    console.log(`[Event] Sale contract listener setup for ${saleAddress}`);
  } catch (error) {
    console.error(`[Event] Failed to setup sale contract listener for ${saleAddress}:`, error);
  }
}

// Start periodic block polling for events
function startBlockPolling(provider: ethers.JsonRpcProvider): void {
  // Poll every 15 seconds
  setInterval(async () => {
    try {
      const currentBlock = await provider.getBlockNumber();
      
      if (lastProcessedBlock === 0) {
        lastProcessedBlock = currentBlock - 100; // Start from 100 blocks ago
      }
      
      if (currentBlock > lastProcessedBlock) {
        await processBlockRange(provider, lastProcessedBlock + 1, currentBlock);
        lastProcessedBlock = currentBlock;
      }
    } catch (error) {
      console.error('[Polling] Error polling blocks:', error);
    }
  }, 15000);
  
  console.log('[Event] Block polling started (15s interval)');
}

// Process a range of blocks for events
async function processBlockRange(
  provider: ethers.JsonRpcProvider,
  fromBlock: number,
  toBlock: number
): Promise<void> {
  try {
    const fractionFactory = new Contract(
      config.contracts.fractionFactory,
      FRACTION_FACTORY_ABI,
      provider
    );
    
    // Query FractionSaleCreated events
    const saleEvents = await fractionFactory.queryFilter(
      fractionFactory.filters.FractionSaleCreated(),
      fromBlock,
      toBlock
    );
    
    // Setup listeners for any new sale contracts
    for (const event of saleEvents) {
      const eventLog = event as ethers.EventLog;
      const args = eventLog.args;
      if (args) {
        setupSaleContractListener(provider, args[2], args[0].toString());
      }
    }
    
    if (saleEvents.length > 0) {
      console.log(`[Polling] Found ${saleEvents.length} new sale contracts in blocks ${fromBlock}-${toBlock}`);
    }
  } catch (error) {
    console.error(`[Polling] Error processing blocks ${fromBlock}-${toBlock}:`, error);
  }
}

// Resync recent blocks on startup
async function resyncRecentBlocks(provider: ethers.JsonRpcProvider): Promise<void> {
  try {
    const currentBlock = await provider.getBlockNumber();
    const startBlock = Math.max(0, currentBlock - 1000); // Last 1000 blocks
    
    console.log(`[Resync] Resyncing blocks ${startBlock} to ${currentBlock}...`);
    
    await processBlockRange(provider, startBlock, currentBlock);
    lastProcessedBlock = currentBlock;
    
    console.log('[Resync] Block resync complete');
  } catch (error) {
    console.error('[Resync] Error during resync:', error);
  }
}

// Remove all event listeners
export function removeEventListeners(): void {
  blockchainService.removeEventListeners();
  console.log('[Event] All blockchain event listeners removed');
}

export default {
  setupEventListeners,
  removeEventListeners,
};
