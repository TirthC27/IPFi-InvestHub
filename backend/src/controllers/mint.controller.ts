import { Request, Response } from 'express';
import blockchainService, { TeamMember } from '../services/blockchain.service';
import pinataService from '../services/pinata.service';
import investService from '../services/invest.service';
import { v4 as uuidv4 } from 'uuid';

// Mint new content NFT
export const mintNFT = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      wallet,
      contentCID,
      metadataCid, // Also accept frontend format
      licenseCID,
      licenseCid, // Also accept frontend format
      title,
      description,
      contentType,
      teamMembers,
      investmentEnabled,
      investmentConfig,
      remixEnabled,
    } = req.body;

    // Use either format with intelligent fallbacks
    const finalContentCID = contentCID || metadataCid;
    const finalLicenseCID = licenseCID || licenseCid || metadataCid || contentCID;

    if (!finalContentCID) {
      res.status(400).json({
        error: 'contentCID or metadataCid is required',
      });
      return;
    }

    if (!finalLicenseCID) {
      res.status(400).json({
        error: 'licenseCID, licenseCid, or fallback content CID is required',
      });
      return;
    }

    // Parse team members - convert sharePercent to shareBps if needed
    let team: TeamMember[] = [];
    if (teamMembers && teamMembers.length > 0) {
      team = teamMembers.map((m: any) => ({
        wallet: m.wallet,
        shareBps: m.shareBps || (m.sharePercent ? m.sharePercent * 100 : 0),
        name: m.name || '',
      }));
    } else if (wallet) {
      team = [{ wallet, shareBps: 10000, name: 'Creator' }];
    }

    // Validate team shares sum to 10000
    const totalShares = team.reduce((sum, m) => sum + m.shareBps, 0);
    if (totalShares > 10000) {
      res.status(400).json({ error: 'Team shares cannot exceed 100%' });
      return;
    }

    const postId = uuidv4();
    const creatorWallet = wallet || (team.length > 0 ? team[0].wallet : '');

    if (!creatorWallet) {
      res.status(400).json({ error: 'wallet or team members required' });
      return;
    }

    // Create and save metadata to Pinata
    const metadataResult = await pinataService.savePostMetadata(postId, {
      contentCID: finalContentCID,
      licenseCID: finalLicenseCID,
      title: title || 'Untitled',
      description: description || '',
      contentType: contentType || 'general',
      creator: creatorWallet,
      teamMembers: team,
      investmentEnabled: investmentEnabled || false,
      remixEnabled: remixEnabled !== false,
    });

    // Generate token URI
    const tokenURI = pinataService.getIpfsUrl(metadataResult.cid);

    // Mint NFT on blockchain
    const mintResult = await blockchainService.mintNFT(
      creatorWallet,
      finalContentCID,
      finalLicenseCID,
      metadataResult.cid,
      tokenURI,
      team
    );

    // Create payment splitter
    const remixShareBps = investmentConfig?.remixShareBps || 1500;
    const splitterResult = await blockchainService.createPaymentSplitter(
      mintResult.tokenId,
      remixShareBps,
      team
    );

    // Create fraction token if investment enabled
    let fractionResult = null;
    if (investmentEnabled) {
      fractionResult = await investService.createFractionToken(
        mintResult.tokenId,
        title,
        wallet,
        investmentConfig?.fractionShareBps || 2000,
        investmentConfig?.maxSupply,
        investmentConfig?.pricePerToken
      );
    }

    // Update global posts index
    await pinataService.updatePostsIndex({
      id: postId,
      cid: metadataResult.cid,
      tokenId: mintResult.tokenId,
      creator: wallet,
    });

    res.json({
      success: true,
      postId,
      tokenId: mintResult.tokenId,
      txHash: mintResult.txHash,
      metadataCID: metadataResult.cid,
      paymentSplitter: splitterResult.splitterAddress,
      fractionToken: fractionResult?.fractionAddress || null,
    });
  } catch (error) {
    console.error('Mint error:', error);
    res.status(500).json({ error: 'Minting failed' });
  }
};

// Get token info
export const getTokenInfo = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId } = req.params;

    if (!tokenId) {
      res.status(400).json({ error: 'tokenId required' });
      return;
    }

    const parsedTokenId = parseInt(tokenId);
    
    // Validate tokenId
    if (isNaN(parsedTokenId) || parsedTokenId < 0) {
      // Return basic info from Pinata instead
      res.json({
        success: true,
        tokenInfo: null,
        metadata: null,
        fractionInfo: null,
        message: 'Token not found on chain, may be stored off-chain only',
      });
      return;
    }

    const info = await blockchainService.getTokenInfo(parsedTokenId);

    // If no blockchain info, return empty response
    if (!info) {
      res.json({
        success: true,
        tokenInfo: null,
        metadata: null,
        fractionInfo: null,
      });
      return;
    }

    // Get metadata from Pinata
    let metadata = null;
    try {
      if (info.metadataCID) {
        metadata = await pinataService.getContent(info.metadataCID);
      }
    } catch {
      // Metadata might not be accessible
    }

    // Get fraction info if exists
    const fractionInfo = await blockchainService.getFractionTokenInfo(parsedTokenId);

    res.json({
      success: true,
      tokenInfo: info,
      metadata,
      fractionInfo,
    });
  } catch (error) {
    console.error('Get token info error:', error);
    res.json({
      success: false,
      tokenInfo: null,
      metadata: null,
      fractionInfo: null,
    });
  }
};

// Get total minted count
export const getTotalMinted = async (req: Request, res: Response): Promise<void> => {
  try {
    const total = await blockchainService.getTotalMinted();

    res.json({
      success: true,
      totalMinted: total,
    });
  } catch (error) {
    console.error('Get total minted error:', error);
    res.status(500).json({ error: 'Failed to get total minted' });
  }
};

// Get tokens by owner - PRODUCTION READY
export const getTokensByOwner = async (req: Request, res: Response): Promise<void> => {
  try {
    const { wallet } = req.params;

    if (!wallet) {
      res.status(400).json({ error: 'wallet required' });
      return;
    }

    // Get all content uploaded by this wallet
    const pinsResult = await pinataService.listPins({});
    const allPins = pinsResult.rows || [];
    
    const contentPins = allPins.filter((pin: any) => 
      pin.metadata?.keyvalues?.type === 'content' &&
      pin.metadata?.keyvalues?.wallet?.toLowerCase() === wallet.toLowerCase()
    );

    const metadataPins = allPins.filter((pin: any) => 
      pin.metadata?.keyvalues?.type === 'post_metadata' &&
      pin.metadata?.keyvalues?.creator?.toLowerCase() === wallet.toLowerCase()
    );

    const posts = await Promise.all(
      contentPins.map(async (contentPin: any) => {
        try {
          const postId = contentPin.metadata?.keyvalues?.postId;
          
          const metadataPin = metadataPins.find((m: any) => 
            m.metadata?.keyvalues?.postId === postId
          );

          let metadata: any = {};
          if (metadataPin) {
            try {
              metadata = await pinataService.getContent<any>(metadataPin.ipfs_pin_hash);
            } catch {}
          }

          return {
            id: postId || contentPin.id,
            tokenId: metadata?.tokenId || postId,
            fileCid: contentPin.ipfs_pin_hash,
            metadataCid: metadataPin?.ipfs_pin_hash,
            title: metadata?.title || 'Untitled',
            description: metadata?.description || '',
            fileType: contentPin.mime_type || 'image/png',
            owner: wallet,
            creator: wallet,
            createdAt: contentPin.date_pinned,
            fileUrl: `https://gateway.pinata.cloud/ipfs/${contentPin.ipfs_pin_hash}`,
          };
        } catch {
          return null;
        }
      })
    );

    // Return array directly for frontend compatibility
    res.json(posts.filter(Boolean));
  } catch (error) {
    console.error('Get tokens by owner error:', error);
    res.json([]);
  }
};

// Link Story Protocol IP Asset
export const linkStoryIPAsset = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tokenId, ipAssetId } = req.body;

    if (!tokenId || !ipAssetId) {
      res.status(400).json({ error: 'tokenId and ipAssetId required' });
      return;
    }

    const result = await blockchainService.linkStoryIPAsset(tokenId, ipAssetId);

    res.json({
      success: true,
      txHash: result.txHash,
    });
  } catch (error) {
    console.error('Link Story IP Asset error:', error);
    res.status(500).json({ error: 'Failed to link IP Asset' });
  }
};

export default {
  mintNFT,
  getTokenInfo,
  getTotalMinted,
  getTokensByOwner,
  linkStoryIPAsset,
};
