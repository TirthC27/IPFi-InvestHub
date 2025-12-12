import { Router } from 'express';
import {
  createInvestment,
  buyFractions,
  getPostFractions,
  getPostMetadata,
  getPostsIndex,
  getSaleInfo,
  getInvestorInfo,
  getUserPosts,
  checkAssetName,
  generateAISummary,
  depositRevenue
} from '../controllers/investment.controller';

const router = Router();

// Create investment for an asset
// POST /api/investments/create
router.post('/create', createInvestment);

// Get purchase transaction data
// POST /api/investments/buy
router.post('/buy', buyFractions);

// Get sale info
// GET /api/investments/sale/:saleAddress
router.get('/sale/:saleAddress', getSaleInfo);

// Get investor info
// GET /api/investments/investor/:saleAddress/:investorAddress
router.get('/investor/:saleAddress/:investorAddress', getInvestorInfo);

// Check asset name uniqueness
// GET /api/investments/check-name/:assetName
router.get('/check-name/:assetName', checkAssetName);

// Generate AI investment summary
// POST /api/investments/ai-summary
router.post('/ai-summary', generateAISummary);

// Deposit revenue to splitter (admin/test)
// POST /api/investments/deposit-revenue
router.post('/deposit-revenue', depositRevenue);

// Get fractions for a post
// GET /api/posts/:postCid/fractions
router.get('/posts/:postCid/fractions', getPostFractions);

// Get metadata for a post
// GET /api/posts/:postCid/metadata', getPostMetadata);
router.get('/posts/:postCid/metadata', getPostMetadata);

// Get global posts index
// GET /api/global/posts_index
router.get('/global/posts_index', getPostsIndex);

// Get user posts
// GET /api/users/:wallet/posts
router.get('/users/:wallet/posts', getUserPosts);

export default router;
