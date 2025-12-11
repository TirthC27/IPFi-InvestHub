import { config } from './env';

// Story Protocol configuration for IP Aenaid Testnet (Chain ID 1315)
export const storyConfig = {
  // Network configuration
  network: {
    name: 'IP Aenaid Testnet',
    chainId: 1315,
    rpcUrl: config.blockchain.rpcUrl,
  },

  // API configuration
  api: {
    key: config.story.apiKey,
    baseUrl: 'https://api.story.foundation',
  },

  // Contract addresses on Aenaid Testnet
  contracts: {
    ipAssetRegistry: config.story.ipAssetRegistry,
    licenseModule: config.story.licenseModule,
    royaltyModule: config.story.royaltyModule,
    // Story Protocol core contracts on testnet
    accessController: '0x0000000000000000000000000000000000000000', // Update with actual
    disputeModule: '0x0000000000000000000000000000000000000000', // Update with actual
    licensingModule: '0x0000000000000000000000000000000000000000', // Update with actual
  },

  // License terms templates
  licenseTerms: {
    commercial: {
      commercialUse: true,
      commercialAttribution: true,
      derivativesAllowed: true,
      derivativesAttribution: true,
      derivativesApproval: false,
      derivativesReciprocal: true,
    },
    nonCommercial: {
      commercialUse: false,
      commercialAttribution: false,
      derivativesAllowed: true,
      derivativesAttribution: true,
      derivativesApproval: false,
      derivativesReciprocal: true,
    },
    noDerivatives: {
      commercialUse: true,
      commercialAttribution: true,
      derivativesAllowed: false,
      derivativesAttribution: false,
      derivativesApproval: false,
      derivativesReciprocal: false,
    },
  },

  // Royalty configuration
  royalty: {
    defaultParentShareBps: 1500, // 15%
    defaultPlatformFeeBps: 250, // 2.5%
    maxRoyaltyBps: 5000, // 50% max
  },
};

// Helper functions for Story Protocol integration
export const storyHelpers = {
  // Format IP Asset metadata for Story Protocol
  formatIPAssetMetadata: (
    name: string,
    description: string,
    contentCID: string,
    attributes: Record<string, any> = {}
  ) => {
    return {
      name,
      description,
      image: `ipfs://${contentCID}`,
      external_url: `https://ipfi.app/asset/${contentCID}`,
      attributes: Object.entries(attributes).map(([trait_type, value]) => ({
        trait_type,
        value,
      })),
    };
  },

  // Format license terms for Story Protocol
  formatLicenseTerms: (
    remixAllowed: boolean,
    commercialAllowed: boolean,
    creditRequired: boolean,
    remixShareBps: number
  ) => {
    return {
      commercialUse: commercialAllowed,
      commercialAttribution: creditRequired,
      derivativesAllowed: remixAllowed,
      derivativesAttribution: creditRequired,
      derivativesApproval: false,
      derivativesReciprocal: true,
      derivativeRevShare: remixShareBps,
    };
  },

  // Calculate royalty splits
  calculateRoyaltySplit: (
    amount: bigint,
    teamShares: { address: string; shareBps: number }[],
    parentShareBps: number,
    platformFeeBps: number
  ) => {
    const platformFee = (amount * BigInt(platformFeeBps)) / BigInt(10000);
    const parentShare = (amount * BigInt(parentShareBps)) / BigInt(10000);
    const remaining = amount - platformFee - parentShare;

    const teamPayouts = teamShares.map((member) => ({
      address: member.address,
      amount: (remaining * BigInt(member.shareBps)) / BigInt(10000),
    }));

    return {
      platformFee,
      parentShare,
      teamPayouts,
    };
  },
};

export default storyConfig;
