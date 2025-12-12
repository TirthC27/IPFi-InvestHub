import { Request, Response } from 'express';
import remixService from '../services/remix.service';
import pinataService from '../services/pinata.service';
import aiService from '../services/ai.service';
import { TeamMember } from '../services/blockchain.service';

// Create remix
export const createRemix = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      parentTokenIds,
      contentCID,
      title,
      description,
      creator,
      teamMembers,
      customParentShares,
    } = req.body;

    if (!parentTokenIds || !contentCID || !title || !creator) {
      res.status(400).json({
        error: 'parentTokenIds, contentCID, title, and creator required',
      });
      return;
    }

    // Parse team members
    const team: TeamMember[] = teamMembers || [
      { wallet: creator, shareBps: 10000, name: 'Remixer' },
    ];

    const result = await remixService.createRemix({
      parentTokenIds,
      contentCID,
      title,
      description: description || '',
      creator,
      teamMembers: team,
      customParentShares,
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error('Create remix error:', error);
    res.status(500).json({ error: error.message || 'Failed to create remix' });
  }
};

// Get remix info
export const getRemixInfo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId } = req.params;

    if (!tokenId) {
      res.status(400).json({ error: 'tokenId required' });
      return;
    }

    const info = await remixService.getRemixInfo(parseInt(tokenId));

    if (!info) {
      res.status(404).json({ error: 'Not a remix or remix info not found' });
      return;
    }

    res.json({
      success: true,
      data: info,
    });
  } catch (error) {
    console.error('Get remix info error:', error);
    res.status(500).json({ error: 'Failed to get remix info' });
  }
};

// Check if token is a remix
export const isRemix = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId } = req.params;

    if (!tokenId) {
      res.status(400).json({ error: 'tokenId required' });
      return;
    }

    const result = await remixService.isRemix(parseInt(tokenId));

    res.json({
      success: true,
      isRemix: result,
    });
  } catch (error) {
    console.error('Check is remix error:', error);
    res.status(500).json({ error: 'Failed to check remix status' });
  }
};

// Get remix tree
export const getRemixTree = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId } = req.params;

    if (!tokenId) {
      res.status(400).json({ error: 'tokenId required' });
      return;
    }

    const tree = await remixService.getRemixTree(parseInt(tokenId));

    res.json({
      success: true,
      data: tree,
    });
  } catch (error) {
    console.error('Get remix tree error:', error);
    res.status(500).json({ error: 'Failed to get remix tree' });
  }
};

// Calculate remix revenue distribution
export const calculateRemixRevenue = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId, revenue } = req.body;

    if (!tokenId || !revenue) {
      res.status(400).json({ error: 'tokenId and revenue required' });
      return;
    }

    const distribution = await remixService.calculateRemixRevenue(
      tokenId,
      BigInt(revenue)
    );

    res.json({
      success: true,
      data: distribution,
    });
  } catch (error) {
    console.error('Calculate remix revenue error:', error);
    res.status(500).json({ error: 'Failed to calculate remix revenue' });
  }
};

// Suggest remix share
export const suggestRemixShare = async (req: Request, res: Response): Promise<void> => {
  try {
    const { originalTokenId, remixTitle, remixDescription } = req.body;

    if (!originalTokenId || !remixTitle) {
      res.status(400).json({ error: 'originalTokenId and remixTitle required' });
      return;
    }

    const suggestion = await remixService.suggestRemixShare(
      originalTokenId,
      remixTitle,
      remixDescription || ''
    );

    res.json({
      success: true,
      data: suggestion,
    });
  } catch (error) {
    console.error('Suggest remix share error:', error);
    res.status(500).json({ error: 'Failed to suggest remix share' });
  }
};

// Get remix graph
export const getRemixGraph = async (req: Request, res: Response): Promise<void> => {
  try {
    const pinsResult = await pinataService.listPins({
      status: 'pinned',
      metadata: {
        keyvalues: {
          type: { value: 'remix_graph', op: 'eq' },
        },
      },
    });

    if (pinsResult.rows.length === 0) {
      res.json({
        success: true,
        data: {
          nodes: [],
          edges: [],
          lastUpdated: new Date().toISOString(),
        },
      });
      return;
    }

    const graph = await pinataService.getContent(pinsResult.rows[0].ipfs_pin_hash);

    res.json({
      success: true,
      data: graph,
    });
  } catch (error) {
    console.error('Get remix graph error:', error);
    res.status(500).json({ error: 'Failed to get remix graph' });
  }
};

// Get user remixes
export const getUserRemixes = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet) {
      res.status(400).json({ error: 'wallet required' });
      return;
    }

    // Get all remixes created by this wallet from Pinata
    const pinsResult = await pinataService.listPins({
      status: 'pinned',
      metadata: {
        keyvalues: {
          type: { value: 'remix', op: 'eq' },
          creator: { value: wallet, op: 'eq' },
        },
      },
    });

    const remixes = await Promise.all(
      pinsResult.rows.map(async (pin: any) => {
        try {
          const metadata = await pinataService.getContent<{
            tokenId?: string;
            title?: string;
            contentCID?: string;
            parentTokenIds?: number[];
          }>(pin.ipfs_pin_hash);
          return {
            tokenId: metadata?.tokenId,
            title: metadata?.title,
            contentCID: metadata?.contentCID,
            parentTokenIds: metadata?.parentTokenIds || [],
            createdAt: pin.date_pinned,
          };
        } catch {
          return null;
        }
      })
    );

    res.json({
      success: true,
      data: remixes.filter(Boolean),
    });
  } catch (error) {
    console.error('Get user remixes error:', error);
    res.status(500).json({ error: 'Failed to get user remixes' });
  }
};

export default {
  createRemix,
  getRemixInfo,
  isRemix,
  getRemixTree,
  calculateRemixRevenue,
  suggestRemixShare,
  getRemixGraph,
  getUserRemixes,
};
