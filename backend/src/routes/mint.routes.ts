import { Router } from 'express';
import mintController from '../controllers/mint.controller';

const router = Router();

// Mint new content NFT
router.post('/', mintController.mintNFT);

// Get token info
router.get('/:tokenId', mintController.getTokenInfo);

// Get total minted
router.get('/stats/total', mintController.getTotalMinted);

// Get tokens by owner
router.get('/owner/:wallet', mintController.getTokensByOwner);

// Link Story Protocol IP Asset
router.post('/link-story', mintController.linkStoryIPAsset);

export default router;
