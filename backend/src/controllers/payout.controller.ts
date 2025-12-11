import { Request, Response } from 'express';
import payoutService from '../services/payout.service';

// Distribute revenue
export const distributeRevenue = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId } = req.body;

    if (!tokenId) {
      res.status(400).json({ error: 'tokenId required' });
      return;
    }

    const result = await payoutService.distributeRevenue(tokenId);

    res.json({
      success: true,
      txHash: result.txHash,
      summary: result.summary,
    });
  } catch (error: any) {
    console.error('Distribute revenue error:', error);
    res.status(500).json({ error: error.message || 'Failed to distribute revenue' });
  }
};

// Route remix revenue
export const routeRemixRevenue = async (req: Request, res: Response): Promise<void> => {
  try {
    const { childTokenId, amount } = req.body;

    if (!childTokenId || !amount) {
      res.status(400).json({ error: 'childTokenId and amount required' });
      return;
    }

    const result = await payoutService.routeRemixRevenue(childTokenId, amount);

    res.json({
      success: true,
      txHash: result.txHash,
      distributions: result.distributions,
    });
  } catch (error: any) {
    console.error('Route remix revenue error:', error);
    res.status(500).json({ error: error.message || 'Failed to route remix revenue' });
  }
};

// Calculate payout preview
export const calculatePayoutPreview = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId, revenue } = req.body;

    if (!tokenId || !revenue) {
      res.status(400).json({ error: 'tokenId and revenue required' });
      return;
    }

    const preview = await payoutService.calculatePayoutPreview(tokenId, revenue);

    res.json({
      success: true,
      data: preview,
    });
  } catch (error) {
    console.error('Calculate payout preview error:', error);
    res.status(500).json({ error: 'Failed to calculate payout preview' });
  }
};

// Get pending withdrawals
export const getPendingWithdrawals = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet) {
      res.status(400).json({ error: 'wallet required' });
      return;
    }

    const pending = await payoutService.getPendingWithdrawals(wallet);

    res.json({
      success: true,
      data: pending,
    });
  } catch (error) {
    console.error('Get pending withdrawals error:', error);
    res.status(500).json({ error: 'Failed to get pending withdrawals' });
  }
};

// Claim all pending
export const claimAllPending = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.body;

    if (!wallet) {
      res.status(400).json({ error: 'wallet required' });
      return;
    }

    const result = await payoutService.claimAllPending(wallet);

    res.json({
      success: true,
      txHashes: result.txHashes,
      totalClaimed: result.totalClaimed,
    });
  } catch (error) {
    console.error('Claim all pending error:', error);
    res.status(500).json({ error: 'Failed to claim pending' });
  }
};

// Get revenue history
export const getRevenueHistory = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId } = req.params;

    if (!tokenId) {
      res.status(400).json({ error: 'tokenId required' });
      return;
    }

    const history = await payoutService.getRevenueHistory(parseInt(tokenId));

    res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    console.error('Get revenue history error:', error);
    res.status(500).json({ error: 'Failed to get revenue history' });
  }
};

// Get earnings summary
export const getEarningsSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet) {
      res.status(400).json({ error: 'wallet required' });
      return;
    }

    const summary = await payoutService.getEarningsSummary(wallet);

    res.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    console.error('Get earnings summary error:', error);
    res.status(500).json({ error: 'Failed to get earnings summary' });
  }
};

export default {
  distributeRevenue,
  routeRemixRevenue,
  calculatePayoutPreview,
  getPendingWithdrawals,
  claimAllPending,
  getRevenueHistory,
  getEarningsSummary,
};
