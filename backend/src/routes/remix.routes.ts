import { Router } from 'express';
import remixController from '../controllers/remix.controller';

const router = Router();

// Create remix
router.post('/', remixController.createRemix);

// Get user remixes
router.get('/user/:wallet', remixController.getUserRemixes);

// Get remix info
router.get('/:tokenId', remixController.getRemixInfo);

// Check if token is a remix
router.get('/:tokenId/is-remix', remixController.isRemix);

// Get remix tree
router.get('/:tokenId/tree', remixController.getRemixTree);

// Calculate remix revenue distribution
router.post('/calculate-revenue', remixController.calculateRemixRevenue);

// Suggest remix share
router.post('/suggest-share', remixController.suggestRemixShare);

// Get remix graph
router.get('/graph/all', remixController.getRemixGraph);

export default router;
