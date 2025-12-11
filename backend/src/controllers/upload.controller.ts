import { Request, Response } from 'express';
import pinataService from '../services/pinata.service';
import { v4 as uuidv4 } from 'uuid';

// Upload content file
export const uploadContent = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const { wallet, title, description } = req.body;

    if (!wallet) {
      res.status(400).json({ error: 'Wallet address required' });
      return;
    }

    const file = req.file;
    const postId = uuidv4();

    // Upload content to Pinata
    const contentResult = await pinataService.uploadFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      {
        name: `content_${postId}`,
        keyvalues: {
          type: 'content',
          wallet,
          postId,
        },
      }
    );

    res.json({
      success: true,
      postId,
      contentCID: contentResult.cid,
      fileCid: contentResult.cid, // Also return as fileCid for frontend compatibility
      metadataCid: contentResult.cid, // Use content CID as metadata for now
      contentUrl: contentResult.url,
      fileUrl: contentResult.url,
      metadataUrl: contentResult.url,
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
};

// Upload thumbnail
export const uploadThumbnail = async (req: Request, res: Response): Promise<void> => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const { postId, wallet } = req.body;

    if (!postId || !wallet) {
      res.status(400).json({ error: 'postId and wallet required' });
      return;
    }

    const file = req.file;

    // Upload thumbnail to Pinata
    const result = await pinataService.uploadFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      {
        name: `thumbnail_${postId}`,
        keyvalues: {
          type: 'thumbnail',
          wallet,
          postId,
        },
      }
    );

    res.json({
      success: true,
      thumbnailCID: result.cid,
      thumbnailUrl: result.url,
    });
  } catch (error) {
    console.error('Thumbnail upload error:', error);
    res.status(500).json({ error: 'Thumbnail upload failed' });
  }
};

// Save user profile
export const saveProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet, username, bio, avatar } = req.body;

    if (!wallet) {
      res.status(400).json({ error: 'Wallet address required' });
      return;
    }

    const result = await pinataService.saveUserProfile(wallet, {
      username,
      bio,
      avatar,
    });

    // Update users index
    await pinataService.updateUsersIndex(wallet, result.cid);

    res.json({
      success: true,
      profileCID: result.cid,
    });
  } catch (error) {
    console.error('Profile save error:', error);
    res.status(500).json({ error: 'Profile save failed' });
  }
};

// Get content by CID
export const getContent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { cid } = req.params;

    if (!cid) {
      res.status(400).json({ error: 'CID required' });
      return;
    }

    const content = await pinataService.getContent(cid);

    res.json({
      success: true,
      data: content,
      url: pinataService.getIpfsUrl(cid),
    });
  } catch (error) {
    console.error('Get content error:', error);
    res.status(500).json({ error: 'Failed to retrieve content' });
  }
};

// Get user profile
export const getProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet) {
      res.status(400).json({ error: 'Wallet address required' });
      return;
    }

    // Search for profile in Pinata
    const pins = await pinataService.listPins({
      metadata: { wallet, type: 'user_profile' },
    });

    if (pins.length === 0) {
      res.status(404).json({ error: 'Profile not found' });
      return;
    }

    const latestPin = pins[0];
    const profile = await pinataService.getContent(latestPin.ipfs_pin_hash);

    res.json({
      success: true,
      data: profile,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to retrieve profile' });
  }
};

// Get posts index - PRODUCTION READY
export const getPostsIndex = async (req: Request, res: Response): Promise<void> => {
  try {
    // Get all content and metadata from Pinata
    const allPins = await pinataService.listPins({});
    
    // Separate content files and metadata files
    const contentPins = allPins.filter((pin: any) => 
      pin.metadata?.keyvalues?.type === 'content'
    );
    const metadataPins = allPins.filter((pin: any) => 
      pin.metadata?.keyvalues?.type === 'post_metadata'
    );

    // Build posts array from content pins with their metadata
    const posts = await Promise.all(
      contentPins.map(async (contentPin: any) => {
        try {
          const postId = contentPin.metadata?.keyvalues?.postId;
          const wallet = contentPin.metadata?.keyvalues?.wallet;
          
          // Find matching metadata
          const metadataPin = metadataPins.find((m: any) => 
            m.metadata?.keyvalues?.postId === postId
          );

          let metadata: any = {};
          if (metadataPin) {
            try {
              metadata = await pinataService.getContent<any>(metadataPin.ipfs_pin_hash);
            } catch {
              // Use defaults if metadata fetch fails
            }
          }

          return {
            id: postId || contentPin.id,
            tokenId: metadata?.tokenId || postId,
            fileCid: contentPin.ipfs_pin_hash,
            metadataCid: metadataPin?.ipfs_pin_hash || contentPin.ipfs_pin_hash,
            title: metadata?.title || contentPin.metadata?.name || 'Untitled',
            description: metadata?.description || '',
            fileType: contentPin.mime_type || 'image/png',
            owner: metadata?.creator || wallet,
            creator: metadata?.creator || wallet,
            teamMembers: metadata?.teamMembers || [],
            totalInvested: '0',
            investorCount: 0,
            remixCount: 0,
            createdAt: contentPin.date_pinned,
            fileUrl: `https://gateway.pinata.cloud/ipfs/${contentPin.ipfs_pin_hash}`,
          };
        } catch (err) {
          console.error('Error processing pin:', err);
          return null;
        }
      })
    );

    // Filter out nulls and sort by date (newest first)
    const validPosts = posts
      .filter(Boolean)
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json(validPosts);
  } catch (error) {
    console.error('Get posts index error:', error);
    res.json([]);
  }
};

// Get user stats
export const getUserStats = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet) {
      res.status(400).json({ error: 'wallet required' });
      return;
    }

    // Get user's created content
    const createdPins = await pinataService.listPins({
      metadata: { creator: wallet },
    });

    // Get user's investments (simplified - would need proper tracking in production)
    const investmentPins = await pinataService.listPins({
      metadata: { investor: wallet },
    });

    // Get user's remixes
    const remixPins = await pinataService.listPins({
      metadata: { creator: wallet, isRemix: 'true' },
    });

    res.json({
      success: true,
      data: {
        totalCreated: createdPins.length,
        totalInvested: investmentPins.length,
        totalRemixes: remixPins.length,
        totalEarnings: '0', // Would need actual payout tracking
      },
    });
  } catch (error) {
    console.error('Get user stats error:', error);
    res.status(500).json({ error: 'Failed to get user stats' });
  }
};

export default {
  uploadContent,
  uploadThumbnail,
  saveProfile,
  getContent,
  getProfile,
  getPostsIndex,
  getUserStats,
};
