import { Request, Response } from 'express';
import aiService from '../services/ai.service';
import pinataService from '../services/pinata.service';

// Generate AI license
export const generateLicense = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      contentType,
      title,
      description,
      allowRemix,
      allowCommercial,
      requireCredit,
      remixSharePercent,
      postId,
    } = req.body;

    if (!title || !description) {
      res.status(400).json({ error: 'Title and description required' });
      return;
    }

    // Generate license using AI
    const license = await aiService.generateLicense(
      contentType || 'general',
      title,
      description,
      {
        allowRemix: allowRemix !== false,
        allowCommercial: allowCommercial === true,
        requireCredit: requireCredit !== false,
        remixSharePercent: remixSharePercent || 15,
      }
    );

    // Save license to Pinata if postId provided
    let licenseCID: string | undefined;
    if (postId) {
      const result = await pinataService.saveLicense(postId, {
        ...license.machineReadable,
        humanReadable: license.humanReadable,
      });
      licenseCID = result.cid;
    }

    res.json({
      success: true,
      license: {
        humanReadable: license.humanReadable,
        machineReadable: license.machineReadable,
        summary: license.summary,
      },
      licenseCID,
      cid: licenseCID, // Also provide as 'cid' for frontend compatibility
    });
  } catch (error) {
    console.error('License generation error:', error);
    res.status(500).json({ error: 'License generation failed' });
  }
};

// Analyze content for licensing suggestions
export const analyzeContent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { contentType, title, description, tags } = req.body;

    if (!title || !description) {
      res.status(400).json({ error: 'Title and description required' });
      return;
    }

    const analysis = await aiService.analyzeContent(
      contentType || 'general',
      title,
      description,
      tags
    );

    res.json({
      success: true,
      analysis,
    });
  } catch (error) {
    console.error('Content analysis error:', error);
    res.status(500).json({ error: 'Content analysis failed' });
  }
};

// Generate enhanced metadata
export const generateMetadata = async (req: Request, res: Response): Promise<void> => {
  try {
    const { title, description, contentType } = req.body;

    if (!title || !description) {
      res.status(400).json({ error: 'Title and description required' });
      return;
    }

    const metadata = await aiService.generateMetadata(
      title,
      description,
      contentType || 'general'
    );

    res.json({
      success: true,
      metadata,
    });
  } catch (error) {
    console.error('Metadata generation error:', error);
    res.status(500).json({ error: 'Metadata generation failed' });
  }
};

// Suggest remix share
export const suggestRemixShare = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      originalTitle,
      originalDescription,
      remixTitle,
      remixDescription,
    } = req.body;

    if (!originalTitle || !remixTitle) {
      res.status(400).json({ error: 'Original and remix titles required' });
      return;
    }

    const suggestion = await aiService.suggestRemixShare(
      originalTitle,
      originalDescription || '',
      remixTitle,
      remixDescription || ''
    );

    res.json({
      success: true,
      suggestion,
    });
  } catch (error) {
    console.error('Remix share suggestion error:', error);
    res.status(500).json({ error: 'Remix share suggestion failed' });
  }
};

export default {
  generateLicense,
  analyzeContent,
  generateMetadata,
  suggestRemixShare,
};
