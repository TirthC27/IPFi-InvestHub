import { Router } from 'express';
import {
  createAsset,
  prepareInvestment,
  recordInvestment,
  getAsset,
  getAssetByToken,
  checkName,
  getUserInvestments,
  getUserAssets,
  getInvestorInfo,
  getAssetCount,
} from '../controllers/asset.controller';

const router = Router();

/**
 * Asset Token Routes
 * New simplified 10,000 token per asset system
 */

// Create new asset with 10,000 tokens
// POST /api/asset/create
router.post('/create', createAsset);

// Prepare investment transaction (returns tx data for frontend to sign)
// POST /api/asset/invest/prepare
router.post('/invest/prepare', prepareInvestment);

// Record investment after frontend tx
// POST /api/asset/invest/record
router.post('/invest/record', recordInvestment);

// Get total assets count
// GET /api/asset/count
router.get('/count', getAssetCount);

// Check name availability and get generated symbol
// GET /api/asset/check-name/:name
router.get('/check-name/:name', checkName);

// Get asset by token address
// GET /api/asset/token/:tokenAddress
router.get('/token/:tokenAddress', getAssetByToken);

// Get asset info by ID
// GET /api/asset/:assetId
router.get('/:assetId', getAsset);

// Get investor info for specific asset
// GET /api/asset/:assetId/investor/:wallet
router.get('/:assetId/investor/:wallet', getInvestorInfo);

// User-specific routes (mounted under /api/user)
export const userAssetRoutes = Router();

// Get user's investment portfolio
// GET /api/user/:wallet/investments
userAssetRoutes.get('/:wallet/investments', getUserInvestments);

// Get user's created assets
// GET /api/user/:wallet/assets
userAssetRoutes.get('/:wallet/assets', getUserAssets);

export default router;
