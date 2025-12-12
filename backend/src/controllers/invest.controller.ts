import { Request, Response } from 'express';
import investService from '../services/invest.service';

// Get investment details
export const getInvestmentDetails = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId } = req.params;

    if (!tokenId) {
      res.status(400).json({ error: 'tokenId required' });
      return;
    }

    const details = await investService.getInvestmentDetails(parseInt(tokenId));

    if (!details) {
      res.status(404).json({ error: 'Investment not found for this token' });
      return;
    }

    res.json({
      success: true,
      data: details,
    });
  } catch (error) {
    console.error('Get investment details error:', error);
    res.status(500).json({ error: 'Failed to get investment details' });
  }
};

// Buy fraction tokens
export const buyTokens = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId, buyer, amount } = req.body;

    if (!tokenId || !buyer || !amount) {
      res.status(400).json({ error: 'tokenId, buyer, and amount required' });
      return;
    }

    const result = await investService.buyTokens(tokenId, buyer, amount);

    res.json({
      success: true,
      txHash: result.txHash,
      totalCost: result.totalCost,
    });
  } catch (error: any) {
    console.error('Buy tokens error:', error);
    res.status(500).json({ error: error.message || 'Failed to buy tokens' });
  }
};

// Calculate expected returns
export const calculateReturns = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId, investmentAmount, estimatedMonthlyRevenue } = req.body;

    if (!tokenId || !investmentAmount || !estimatedMonthlyRevenue) {
      res.status(400).json({
        error: 'tokenId, investmentAmount, and estimatedMonthlyRevenue required',
      });
      return;
    }

    const returns = await investService.calculateExpectedReturns(
      tokenId,
      investmentAmount,
      estimatedMonthlyRevenue
    );

    res.json({
      success: true,
      data: returns,
    });
  } catch (error: any) {
    console.error('Calculate returns error:', error);
    res.status(500).json({ error: error.message || 'Failed to calculate returns' });
  }
};

// Get investor info
export const getInvestorInfo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId, wallet } = req.params;

    if (!tokenId || !wallet) {
      res.status(400).json({ error: 'tokenId and wallet required' });
      return;
    }

    const info = await investService.getInvestorInfo(parseInt(tokenId), wallet);

    if (!info) {
      res.status(404).json({ error: 'Investor info not found' });
      return;
    }

    res.json({
      success: true,
      data: info,
    });
  } catch (error) {
    console.error('Get investor info error:', error);
    res.status(500).json({ error: 'Failed to get investor info' });
  }
};

// Get wallet investments
export const getWalletInvestments = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet) {
      res.status(400).json({ error: 'wallet required' });
      return;
    }

    const investments = await investService.getWalletInvestments(wallet);

    // Transform to Post-like format for frontend
    const posts = investments.map(inv => ({
      id: inv.postId,
      tokenId: inv.tokenId,
      fileCid: inv.post?.contentCID || inv.post?.fileCid || '',
      metadataCid: inv.post?.metadataCid || '',
      title: inv.post?.title || `Asset #${inv.tokenId}`,
      description: inv.post?.description || '',
      owner: inv.post?.creator || '',
      creator: inv.post?.creator || '',
      totalInvested: inv.amount,
      createdAt: inv.timestamp,
      investmentTxHash: inv.txHash,
    }));

    res.json({
      success: true,
      data: posts,
    });
  } catch (error) {
    console.error('Get wallet investments error:', error);
    res.status(500).json({ error: 'Failed to get wallet investments' });
  }
};

// Create fraction token for existing NFT
export const createFractionToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      tokenId,
      title,
      creator,
      fractionShareBps,
      maxSupply,
      pricePerToken,
    } = req.body;

    if (!tokenId || !title || !creator || !fractionShareBps) {
      res.status(400).json({
        error: 'tokenId, title, creator, and fractionShareBps required',
      });
      return;
    }

    const result = await investService.createFractionToken(
      tokenId,
      title,
      creator,
      fractionShareBps,
      maxSupply,
      pricePerToken
    );

    res.json({
      success: true,
      fractionAddress: result.fractionAddress,
      txHash: result.txHash,
    });
  } catch (error: any) {
    console.error('Create fraction token error:', error);
    res.status(500).json({ error: error.message || 'Failed to create fraction token' });
  }
};

// Record simple investment (direct IP transfer already happened on-chain)
export const recordInvestment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId, buyer, amount, txHash } = req.body;

    if (!tokenId || !buyer || !amount) {
      res.status(400).json({ error: 'tokenId, buyer, and amount required' });
      return;
    }

    // Record the investment
    const result = await investService.recordInvestment(tokenId, buyer, amount, txHash);

    res.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error('Record investment error:', error);
    res.status(500).json({ error: error.message || 'Failed to record investment' });
  }
};

export default {
  getInvestmentDetails,
  buyTokens,
  calculateReturns,
  getInvestorInfo,
  getWalletInvestments,
  createFractionToken,
  recordInvestment,
};
