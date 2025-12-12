import { Request, Response } from 'express';
import assetService from '../services/asset.service';
import { ethers } from 'ethers';

/**
 * Create a new asset with 10,000 tokens
 * POST /api/asset/create
 * 
 * Body: {
 *   assetName: string,       // Unique asset name
 *   valuation: string,       // Valuation in IP (e.g., "100" for 100 IP)
 *   creator: string,         // Creator wallet address
 *   postCid?: string,        // Optional IPFS CID for metadata update
 * }
 */
export const createAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assetName, valuation, creator, postCid } = req.body;

    // Validate required fields
    if (!assetName || typeof assetName !== 'string') {
      res.status(400).json({ error: 'assetName is required' });
      return;
    }

    if (!valuation || isNaN(parseFloat(valuation))) {
      res.status(400).json({ error: 'valuation must be a valid number' });
      return;
    }

    if (!creator || !ethers.isAddress(creator)) {
      res.status(400).json({ error: 'creator must be a valid address' });
      return;
    }

    // Validate asset name length
    if (assetName.length > 50) {
      res.status(400).json({ error: 'Asset name must be 50 characters or less' });
      return;
    }

    // Check name availability
    const nameAvailable = await assetService.isNameAvailable(assetName);
    if (!nameAvailable) {
      res.status(409).json({ 
        error: 'Asset name already exists',
        message: `The asset name "${assetName}" is already taken. Please choose a different name.`
      });
      return;
    }

    // Create asset
    const result = await assetService.createAsset({
      assetName,
      valuation,
      creator,
      postCid,
    });

    console.log(`Asset created: ${assetName} (ID: ${result.assetId}, Token: ${result.tokenAddress})`);

    res.status(201).json({
      success: true,
      message: '10,000 tokens created and minted to creator',
      data: {
        assetId: result.assetId,
        tokenAddress: result.tokenAddress,
        tokenSymbol: result.tokenSymbol,
        tokenName: result.tokenName,
        totalSupply: result.totalSupply,
        txHash: result.txHash,
      },
    });
  } catch (error: any) {
    console.error('Create asset error:', error);
    res.status(500).json({ 
      error: 'Failed to create asset',
      message: error.message 
    });
  }
};

/**
 * Get investment transaction data (for frontend to sign)
 * POST /api/asset/invest/prepare
 * 
 * Body: {
 *   assetId: number,
 *   investor: string,
 *   amountIP: string,        // Amount in IP (e.g., "10" for 10 IP)
 * }
 */
export const prepareInvestment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assetId, investor, amountIP } = req.body;

    if (assetId === undefined || isNaN(parseInt(assetId))) {
      res.status(400).json({ error: 'assetId is required' });
      return;
    }

    if (!investor || !ethers.isAddress(investor)) {
      res.status(400).json({ error: 'investor must be a valid address' });
      return;
    }

    if (!amountIP || isNaN(parseFloat(amountIP))) {
      res.status(400).json({ error: 'amountIP must be a valid number' });
      return;
    }

    // Get asset info to calculate tokens
    const assetInfo = await assetService.getAssetInfo(parseInt(assetId));
    if (!assetInfo) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }

    // Check investor is not creator
    if (investor.toLowerCase() === assetInfo.creator.toLowerCase()) {
      res.status(400).json({ error: 'Creator cannot invest in their own asset' });
      return;
    }

    const amountWei = ethers.parseEther(amountIP);
    const valuationWei = ethers.parseEther(assetInfo.valuation);
    const totalSupplyWei = ethers.parseEther(assetInfo.totalSupply);

    // Calculate expected tokens
    const tokensWei = assetService.calculateTokensForInvestment(
      amountWei,
      valuationWei,
      totalSupplyWei
    );

    // Get tx data
    const txData = assetService.getInvestmentTxData(parseInt(assetId));

    res.json({
      success: true,
      data: {
        txData: {
          to: txData.to,
          data: txData.data,
          value: amountWei.toString(),
        },
        expectedTokens: ethers.formatEther(tokensWei),
        expectedOwnershipBps: Number((tokensWei * BigInt(10000)) / totalSupplyWei),
        assetInfo: {
          assetId: assetInfo.assetId,
          assetName: assetInfo.assetName,
          tokenSymbol: assetInfo.tokenSymbol,
          creator: assetInfo.creator,
          valuation: assetInfo.valuation,
          pricePerToken: assetInfo.pricePerToken,
          availableForSale: assetInfo.availableForSale,
        },
      },
    });
  } catch (error: any) {
    console.error('Prepare investment error:', error);
    res.status(500).json({ 
      error: 'Failed to prepare investment',
      message: error.message 
    });
  }
};

/**
 * Record investment result after frontend tx
 * POST /api/asset/invest/record
 * 
 * Body: {
 *   assetId: number,
 *   investor: string,
 *   txHash: string,
 * }
 */
export const recordInvestment = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assetId, investor, txHash } = req.body;

    if (assetId === undefined) {
      res.status(400).json({ error: 'assetId is required' });
      return;
    }

    if (!investor || !ethers.isAddress(investor)) {
      res.status(400).json({ error: 'investor must be a valid address' });
      return;
    }

    if (!txHash) {
      res.status(400).json({ error: 'txHash is required' });
      return;
    }

    const result = await assetService.getInvestmentResult(
      parseInt(assetId),
      investor,
      txHash
    );

    res.json({
      success: true,
      data: {
        tokensReceived: result.tokensReceived,
        ownershipBps: result.ownershipBps,
        ownershipPercent: (result.ownershipBps / 100).toFixed(2),
        txHash: result.txHash,
      },
    });
  } catch (error: any) {
    console.error('Record investment error:', error);
    res.status(500).json({ 
      error: 'Failed to record investment',
      message: error.message 
    });
  }
};

/**
 * Get asset info
 * GET /api/asset/:assetId
 */
export const getAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assetId } = req.params;

    if (!assetId || isNaN(parseInt(assetId))) {
      res.status(400).json({ error: 'Valid assetId is required' });
      return;
    }

    const info = await assetService.getAssetInfo(parseInt(assetId));
    if (!info) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }

    res.json({
      success: true,
      data: info,
    });
  } catch (error: any) {
    console.error('Get asset error:', error);
    res.status(500).json({ 
      error: 'Failed to get asset',
      message: error.message 
    });
  }
};

/**
 * Get asset by token address
 * GET /api/asset/token/:tokenAddress
 */
export const getAssetByToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenAddress } = req.params;

    if (!tokenAddress || !ethers.isAddress(tokenAddress)) {
      res.status(400).json({ error: 'Valid token address is required' });
      return;
    }

    const info = await assetService.getAssetInfoByAddress(tokenAddress);
    if (!info) {
      res.status(404).json({ error: 'Asset not found' });
      return;
    }

    res.json({
      success: true,
      data: info,
    });
  } catch (error: any) {
    console.error('Get asset by token error:', error);
    res.status(500).json({ 
      error: 'Failed to get asset',
      message: error.message 
    });
  }
};

/**
 * Check name availability
 * GET /api/asset/check-name/:name
 */
export const checkName = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name } = req.params;

    if (!name) {
      res.status(400).json({ error: 'Name is required' });
      return;
    }

    const available = await assetService.isNameAvailable(name);
    const symbol = await assetService.generateSymbol(name);

    res.json({
      success: true,
      data: {
        name,
        available,
        generatedSymbol: symbol,
      },
    });
  } catch (error: any) {
    console.error('Check name error:', error);
    res.status(500).json({ 
      error: 'Failed to check name',
      message: error.message 
    });
  }
};

/**
 * Get user's investments portfolio
 * GET /api/user/:wallet/investments
 */
export const getUserInvestments = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet || !ethers.isAddress(wallet)) {
      res.status(400).json({ error: 'Valid wallet address is required' });
      return;
    }

    const portfolio = await assetService.getInvestorPortfolio(wallet);

    res.json({
      success: true,
      data: {
        wallet,
        totalAssets: portfolio.length,
        investments: portfolio.map(inv => ({
          assetId: inv.assetId,
          tokenAddress: inv.tokenAddress,
          assetName: inv.assetName,
          tokenBalance: inv.balanceFormatted,
          investedAmount: inv.investedFormatted,
          ownershipPercent: inv.ownershipPercent,
          ownershipBps: inv.ownershipBps,
        })),
      },
    });
  } catch (error: any) {
    console.error('Get user investments error:', error);
    res.status(500).json({ 
      error: 'Failed to get investments',
      message: error.message 
    });
  }
};

/**
 * Get user's created assets
 * GET /api/user/:wallet/assets
 */
export const getUserAssets = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet || !ethers.isAddress(wallet)) {
      res.status(400).json({ error: 'Valid wallet address is required' });
      return;
    }

    const assets = await assetService.getCreatorAssets(wallet);

    res.json({
      success: true,
      data: {
        wallet,
        totalAssets: assets.length,
        assets,
      },
    });
  } catch (error: any) {
    console.error('Get user assets error:', error);
    res.status(500).json({ 
      error: 'Failed to get assets',
      message: error.message 
    });
  }
};

/**
 * Get investor info for specific asset
 * GET /api/asset/:assetId/investor/:wallet
 */
export const getInvestorInfo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { assetId, wallet } = req.params;

    if (!assetId || isNaN(parseInt(assetId))) {
      res.status(400).json({ error: 'Valid assetId is required' });
      return;
    }

    if (!wallet || !ethers.isAddress(wallet)) {
      res.status(400).json({ error: 'Valid wallet address is required' });
      return;
    }

    const info = await assetService.getInvestorInfoForAsset(parseInt(assetId), wallet);
    if (!info) {
      res.status(404).json({ error: 'Investor info not found' });
      return;
    }

    res.json({
      success: true,
      data: info,
    });
  } catch (error: any) {
    console.error('Get investor info error:', error);
    res.status(500).json({ 
      error: 'Failed to get investor info',
      message: error.message 
    });
  }
};

/**
 * Get total assets count
 * GET /api/asset/count
 */
export const getAssetCount = async (req: Request, res: Response): Promise<void> => {
  try {
    const count = await assetService.getTotalAssets();

    res.json({
      success: true,
      data: { count },
    });
  } catch (error: any) {
    console.error('Get asset count error:', error);
    res.status(500).json({ 
      error: 'Failed to get asset count',
      message: error.message 
    });
  }
};
