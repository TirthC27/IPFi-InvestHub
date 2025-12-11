import blockchainService from '../services/blockchain.service';
import pinataService from '../services/pinata.service';

// Setup blockchain event listeners
export function setupEventListeners(): void {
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
        // Remix graph is updated during creation
        // Additional processing can be added here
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
