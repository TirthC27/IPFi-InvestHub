import { Router } from 'express';
import aiController from '../controllers/ai.controller';

const router = Router();

// Generate AI license
router.post('/license', aiController.generateLicense);

// Analyze content for licensing suggestions
router.post('/analyze', aiController.analyzeContent);

// Generate enhanced metadata
router.post('/metadata', aiController.generateMetadata);

// Suggest remix share
router.post('/remix-share', aiController.suggestRemixShare);

export default router;
