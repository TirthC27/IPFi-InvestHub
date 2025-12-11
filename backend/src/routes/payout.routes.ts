import { Router } from 'express';
import payoutController from '../controllers/payout.controller';

const router = Router();

// Distribute revenue
router.post('/distribute', payoutController.distributeRevenue);

// Route remix revenue
router.post('/remix-revenue', payoutController.routeRemixRevenue);

// Calculate payout preview
router.post('/preview', payoutController.calculatePayoutPreview);

// Get pending withdrawals
router.get('/pending/:wallet', payoutController.getPendingWithdrawals);

// Claim all pending
router.post('/claim', payoutController.claimAllPending);

// Get revenue history
router.get('/history/:tokenId', payoutController.getRevenueHistory);

// Get earnings summary
router.get('/earnings/:wallet', payoutController.getEarningsSummary);

export default router;
