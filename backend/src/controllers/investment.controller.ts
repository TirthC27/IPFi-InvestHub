import { Request, Response } from 'express';
import investmentService from '../services/investment.service';
import indexService from '../services/index.service';
import pinataService from '../services/pinata.service';
import { ethers } from 'ethers';

/**
 * Create investment for an asset
 * POST /api/investments/create
 */
export const createInvestment = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      ownerWallet,
      postCid,
      assetName,
      fractionBpsToSell,
      fundingGoalNativeWei,
      pricePerTokenWei
    } = req.body;

    // Validate required fields
    if (!ownerWallet || !postCid || !assetName) {
      res.status(400).json({
        error: 'Missing required fields: ownerWallet, postCid, assetName'
      });
      return;
    }

    if (!fractionBpsToSell || fractionBpsToSell <= 0 || fractionBpsToSell > 10000) {
      res.status(400).json({
        error: 'fractionBpsToSell must be between 1 and 10000 (basis points)'
      });
      return;
    }

    if (!fundingGoalNativeWei || !pricePerTokenWei) {
      res.status(400).json({
        error: 'Missing fundingGoalNativeWei or pricePerTokenWei'
      });
      return;
    }

    // Validate wallet signature if provided
    const walletSig = req.headers['x-wallet-sig'] as string;
    if (walletSig) {
      // Verify signature matches ownerWallet
      const message = JSON.stringify({ postCid, assetName, fractionBpsToSell });
      try {
        const recoveredAddress = ethers.verifyMessage(message, walletSig);
        if (recoveredAddress.toLowerCase() !== ownerWallet.toLowerCase()) {
          res.status(401).json({ error: 'Invalid wallet signature' });
          return;
        }
      } catch (sigError) {
        res.status(401).json({ error: 'Signature verification failed' });
        return;
      }
    }

    // Create investment
    const result = await investmentService.createInvestment({
      ownerWallet,
      postCid,
      assetName,
      fractionBpsToSell,
      fundingGoalNativeWei,
      pricePerTokenWei
    });

    console.log('Investment created successfully:', result);

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (error: any) {
    console.error('Create investment error:', error);

    // Handle 409 conflict for duplicate asset names
    if (error.statusCode === 409) {
      res.status(409).json({
        error: error.message,
        conflictingPostCid: error.conflictingPostCid
      });
      return;
    }

    res.status(500).json({
      error: error.message || 'Failed to create investment'
    });
  }
};

/**
 * Get purchase transaction data for buying fractions
 * POST /api/investments/buy
 */
export const buyFractions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { buyerWallet, saleAddress, amountTokens } = req.body;

    if (!buyerWallet || !saleAddress || !amountTokens) {
      res.status(400).json({
        error: 'Missing required fields: buyerWallet, saleAddress, amountTokens'
      });
      return;
    }

    if (amountTokens <= 0) {
      res.status(400).json({ error: 'amountTokens must be positive' });
      return;
    }

    const result = await investmentService.getPurchaseTransactionData({
      buyerWallet,
      saleAddress,
      amountTokens
    });

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (error: any) {
    console.error('Buy fractions error:', error);
    res.status(500).json({
      error: error.message || 'Failed to get purchase transaction data'
    });
  }
};

/**
 * Get fractions data for a post
 * GET /api/posts/:postCid/fractions
 */
export const getPostFractions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { postCid } = req.params;

    if (!postCid) {
      res.status(400).json({ error: 'postCid required' });
      return;
    }

    const fractions = await investmentService.getFractionsData(postCid);

    if (!fractions) {
      res.status(404).json({ error: 'Fractions data not found' });
      return;
    }

    res.status(200).json({
      success: true,
      data: fractions
    });
  } catch (error: any) {
    console.error('Get fractions error:', error);
    res.status(500).json({
      error: error.message || 'Failed to get fractions data'
    });
  }
};

/**
 * Get metadata for a post
 * GET /api/posts/:postCid/metadata
 */
export const getPostMetadata = async (req: Request, res: Response): Promise<void> => {
  try {
    const { postCid } = req.params;

    if (!postCid) {
      res.status(400).json({ error: 'postCid required' });
      return;
    }

    const metadata = await pinataService.getContent<any>(postCid);

    res.status(200).json({
      success: true,
      data: metadata
    });
  } catch (error: any) {
    console.error('Get metadata error:', error);
    res.status(500).json({
      error: error.message || 'Failed to get metadata'
    });
  }
};

/**
 * Get global posts index
 * GET /api/global/posts_index
 */
export const getPostsIndex = async (req: Request, res: Response): Promise<void> => {
  try {
    const index = await indexService.getPostsIndex();

    res.status(200).json({
      success: true,
      data: index
    });
  } catch (error: any) {
    console.error('Get posts index error:', error);
    res.status(500).json({
      error: error.message || 'Failed to get posts index'
    });
  }
};

/**
 * Get sale info for a sale contract
 * GET /api/investments/sale/:saleAddress
 */
export const getSaleInfo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { saleAddress } = req.params;

    if (!saleAddress) {
      res.status(400).json({ error: 'saleAddress required' });
      return;
    }

    const saleInfo = await investmentService.getSaleInfo(saleAddress);

    res.status(200).json({
      success: true,
      data: saleInfo
    });
  } catch (error: any) {
    console.error('Get sale info error:', error);
    res.status(500).json({
      error: error.message || 'Failed to get sale info'
    });
  }
};

/**
 * Get investor info
 * GET /api/investments/investor/:saleAddress/:investorAddress
 */
export const getInvestorInfo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { saleAddress, investorAddress } = req.params;

    if (!saleAddress || !investorAddress) {
      res.status(400).json({ error: 'saleAddress and investorAddress required' });
      return;
    }

    const investorInfo = await investmentService.getInvestorInfo(saleAddress, investorAddress);

    res.status(200).json({
      success: true,
      data: investorInfo
    });
  } catch (error: any) {
    console.error('Get investor info error:', error);
    res.status(500).json({
      error: error.message || 'Failed to get investor info'
    });
  }
};

/**
 * Get posts for a specific user/wallet
 * GET /api/users/:wallet/posts
 */
export const getUserPosts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet) {
      res.status(400).json({ error: 'wallet required' });
      return;
    }

    const index = await indexService.getPostsIndex();
    const userPosts = index.posts.filter(
      p => p.owner.toLowerCase() === wallet.toLowerCase()
    );

    res.status(200).json({
      success: true,
      data: userPosts
    });
  } catch (error: any) {
    console.error('Get user posts error:', error);
    res.status(500).json({
      error: error.message || 'Failed to get user posts'
    });
  }
};

/**
 * Check if asset name is unique
 * GET /api/investments/check-name/:assetName
 */
export const checkAssetName = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assetName } = req.params;

    if (!assetName) {
      res.status(400).json({ error: 'assetName required' });
      return;
    }

    const result = await indexService.isAssetNameUnique(assetName);

    res.status(200).json({
      success: true,
      unique: result.unique,
      conflictingPostCid: result.conflictingPostCid
    });
  } catch (error: any) {
    console.error('Check asset name error:', error);
    res.status(500).json({
      error: error.message || 'Failed to check asset name'
    });
  }
};

/**
 * Generate AI investment summary
 * POST /api/investments/ai-summary
 */
export const generateAISummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assetName, description, fractionBpsToSell, fundingGoalNativeWei } = req.body;

    if (!assetName || !description || !fractionBpsToSell || !fundingGoalNativeWei) {
      res.status(400).json({
        error: 'Missing required fields for AI summary generation'
      });
      return;
    }

    const result = await investmentService.generateInvestmentSummary(
      assetName,
      description,
      fractionBpsToSell,
      fundingGoalNativeWei
    );

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (error: any) {
    console.error('Generate AI summary error:', error);
    res.status(500).json({
      error: error.message || 'Failed to generate AI summary'
    });
  }
};

/**
 * Deposit revenue to payment splitter (admin/test)
 * POST /api/investments/deposit-revenue
 */
export const depositRevenue = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId, amountWei } = req.body;

    if (!tokenId || !amountWei) {
      res.status(400).json({ error: 'tokenId and amountWei required' });
      return;
    }

    const result = await investmentService.depositRevenueToSplitter(tokenId, amountWei);

    res.status(200).json({
      success: true,
      ...result
    });
  } catch (error: any) {
    console.error('Deposit revenue error:', error);
    res.status(500).json({
      error: error.message || 'Failed to deposit revenue'
    });
  }
};
