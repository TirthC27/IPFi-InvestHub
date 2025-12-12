import dotenv from 'dotenv';
import path from 'path';

// Load .env from backend directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Pinata
  pinata: {
    apiKey: process.env.PINATA_API_KEY || '',
    secretKey: process.env.PINATA_SECRET_KEY || '',
    jwt: process.env.PINATA_JWT || '',
    gateway: process.env.PINATA_GATEWAY || 'https://gateway.pinata.cloud/ipfs',
  },

  // Blockchain
  blockchain: {
    privateKey: process.env.PRIVATE_KEY || '',
    rpcUrl: process.env.RPC_URL || process.env.AENAID_RPC_URL || 'https://aeneid.storyrpc.io',
    chainId: parseInt(process.env.CHAIN_ID || '1315', 10),
  },

  // Contract Addresses
  contracts: {
    adminRegistry: process.env.ADMIN_REGISTRY_ADDRESS || '',
    crewNFT: process.env.CREW_NFT_ADDRESS || '',
    paymentSplitterFactory: process.env.PAYMENT_SPLITTER_FACTORY_ADDRESS || '',
    fractionFactory: process.env.FRACTION_FACTORY_ADDRESS || '',
    assetTokenFactory: process.env.ASSET_TOKEN_FACTORY_ADDRESS || '',
    remixLinker: process.env.REMIX_LINKER_ADDRESS || '',
  },

  // Story Protocol
  story: {
    apiKey: process.env.STORY_API_KEY || '',
    ipAssetRegistry: process.env.STORY_IP_ASSET_REGISTRY || '',
    licenseModule: process.env.STORY_LICENSE_MODULE || '',
    royaltyModule: process.env.STORY_ROYALTY_MODULE || '',
  },

  // Gemini AI
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
  },

  // Platform
  platform: {
    feeBps: parseInt(process.env.PLATFORM_FEE_BPS || '250', 10),
    wallet: process.env.PLATFORM_WALLET || '',
  },
};

export default config;
