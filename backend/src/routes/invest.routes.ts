import { Router } from 'express';
import investController from '../controllers/invest.controller';

const router = Router();

// Get investment details
router.get('/:tokenId', investController.getInvestmentDetails);

// Buy fraction tokens
router.post('/buy', investController.buyTokens);

// Record simple investment (direct IP transfer)
router.post('/record', investController.recordInvestment);

// Calculate expected returns
router.post('/calculate-returns', investController.calculateReturns);

// Get investor info
router.get('/:tokenId/investor/:wallet', investController.getInvestorInfo);

// Get wallet investments
router.get('/wallet/:wallet', investController.getWalletInvestments);

// Create fraction token
router.post('/create', investController.createFractionToken);

export default router;
