import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Types
export interface TeamMember {
  wallet: string;
  sharePercent: number;
  shareBps?: number;
  name?: string;
}

export interface Post {
  id?: string;
  tokenId?: string;
  fileCid: string;
  metadataCid?: string;
  title?: string;
  description?: string;
  tags?: string[];
  fileType?: string;
  owner?: string;
  creator?: string;
  teamMembers?: TeamMember[];
  totalInvested?: string;
  investorCount?: number;
  remixCount?: number;
  parentTokenId?: string;
  remixes?: { tokenId: string; title?: string; owner?: string }[];
  contractAddress?: string;
  createdAt?: string;
  fileUrl?: string;
}

export interface UploadResponse {
  fileCid: string;
  metadataCid: string;
  fileUrl: string;
  metadataUrl: string;
}

export interface UserStats {
  totalCreated: number;
  totalInvested: number;
  totalRemixes: number;
  totalEarnings: string;
}

// Upload endpoints
export const uploadContent = async (file: File, wallet: string, title?: string, description?: string) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('wallet', wallet);
  if (title) formData.append('title', title);
  if (description) formData.append('description', description);

  const response = await apiClient.post('/upload/content', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const uploadThumbnail = async (file: File, postId: string, wallet: string) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('postId', postId);
  formData.append('wallet', wallet);

  const response = await apiClient.post('/upload/thumbnail', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const getContent = async (cid: string) => {
  const response = await apiClient.get(`/upload/content/${cid}`);
  return response.data;
};

export const getPosts = async () => {
  const response = await apiClient.get('/upload/posts');
  return response.data;
};

export const getProfile = async (wallet: string) => {
  const response = await apiClient.get(`/upload/profile/${wallet}`);
  return response.data;
};

export const saveProfile = async (wallet: string, data: { username?: string; bio?: string; avatar?: string }) => {
  const response = await apiClient.post('/upload/profile', { wallet, ...data });
  return response.data;
};

// AI endpoints
export const generateLicense = async (data: {
  contentType?: string;
  title: string;
  description: string;
  allowRemix?: boolean;
  allowCommercial?: boolean;
  requireCredit?: boolean;
  remixSharePercent?: number;
  postId?: string;
  isRemix?: boolean;
  parentTitle?: string;
}) => {
  const response = await apiClient.post('/ai/license', data);
  return response.data;
};

export const analyzeContent = async (data: {
  contentType?: string;
  title: string;
  description: string;
  tags?: string[];
}) => {
  const response = await apiClient.post('/ai/analyze', data);
  return response.data;
};

// Mint endpoints
export const mintNFT = async (data: {
  wallet?: string;
  metadataCid?: string;
  contentCID?: string;
  licenseCid?: string;
  licenseCID?: string;
  title?: string;
  description?: string;
  contentType?: string;
  teamMembers?: TeamMember[];
  investmentEnabled?: boolean;
  remixEnabled?: boolean;
}) => {
  // Ensure licenseCid is provided - use metadataCid as fallback if needed
  const payload = {
    ...data,
    licenseCid: data.licenseCid || data.licenseCID || data.metadataCid || data.contentCID,
    contentCID: data.contentCID || data.metadataCid,
    title: data.title || 'Untitled',
    wallet: data.wallet,
  };

  // Remove undefined fields to avoid confusion
  Object.keys(payload).forEach(key => {
    if (payload[key as keyof typeof payload] === undefined) {
      delete payload[key as keyof typeof payload];
    }
  });

  const response = await apiClient.post('/mint', payload);
  return response.data;
};

export const getTokenInfo = async (tokenId: number | string) => {
  const response = await apiClient.get(`/mint/${tokenId}`);
  return response.data;
};

export const getTokensByOwner = async (wallet: string) => {
  const response = await apiClient.get(`/mint/owner/${wallet}`);
  return response.data;
};

export const getTotalMinted = async () => {
  const response = await apiClient.get('/mint/stats/total');
  return response.data;
};

// Invest endpoints
export const getInvestmentDetails = async (tokenId: number | string) => {
  const response = await apiClient.get(`/invest/${tokenId}`);
  return response.data;
};

export const buyFractionTokens = async (tokenId: number | string, buyer: string, amount: string) => {
  const response = await apiClient.post('/invest/buy', { tokenId, buyer, amount });
  return response.data;
};

export const calculateReturns = async (tokenId: number | string, investmentAmount: string, estimatedMonthlyRevenue: string) => {
  const response = await apiClient.post('/invest/calculate-returns', {
    tokenId,
    investmentAmount,
    estimatedMonthlyRevenue,
  });
  return response.data;
};

export const createFractionToken = async (data: {
  tokenId: number | string;
  title: string;
  creator: string;
  fractionShareBps: number;
  maxSupply?: string;
  pricePerToken?: string;
}) => {
  const response = await apiClient.post('/invest/create', data);
  return response.data;
};

// Remix endpoints
export const createRemixPost = async (data: {
  parentTokenIds: number[];
  contentCID: string;
  title: string;
  description?: string;
  creator: string;
  teamMembers?: { wallet: string; shareBps: number; name?: string }[];
  customParentShares?: number[];
}) => {
  const response = await apiClient.post('/remix', data);
  return response.data;
};

export const getRemixInfo = async (tokenId: number | string) => {
  const response = await apiClient.get(`/remix/${tokenId}`);
  return response.data;
};

export const getRemixTree = async (tokenId: number | string) => {
  const response = await apiClient.get(`/remix/${tokenId}/tree`);
  return response.data;
};

export const getRemixGraph = async () => {
  const response = await apiClient.get('/remix/graph/all');
  return response.data;
};

// Payout endpoints
export const distributeRevenue = async (tokenId: number | string) => {
  const response = await apiClient.post('/payout/distribute', { tokenId });
  return response.data;
};

export const calculatePayoutPreview = async (tokenId: number | string, revenue: string) => {
  const response = await apiClient.post('/payout/preview', { tokenId, revenue });
  return response.data;
};

export const getPendingWithdrawals = async (wallet: string) => {
  const response = await apiClient.get(`/payout/pending/${wallet}`);
  return response.data;
};

export const claimPending = async (wallet: string) => {
  const response = await apiClient.post('/payout/claim', { wallet });
  return response.data;
};

export const getEarningsSummary = async (wallet: string) => {
  const response = await apiClient.get(`/payout/earnings/${wallet}`);
  return response.data;
};

// API object for convenience (used by components)
export const api = {
  // Upload
  uploadFile: async (file: File, wallet: string, metadata: { title?: string; description?: string; tags?: string[] }): Promise<UploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('wallet', wallet);
    if (metadata.title) formData.append('title', metadata.title);
    if (metadata.description) formData.append('description', metadata.description);
    if (metadata.tags) formData.append('tags', JSON.stringify(metadata.tags));
    const response = await apiClient.post('/upload/content', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
  getMetadata: getContent,
  
  // Posts
  getPosts: async (options?: { sortBy?: string; limit?: number }): Promise<Post[]> => {
    try {
      const response = await apiClient.get('/upload/posts', { params: options });
      // Handle different response formats
      if (response.data?.data?.posts) {
        return response.data.data.posts;
      }
      if (response.data?.posts) {
        return response.data.posts;
      }
      if (Array.isArray(response.data)) {
        return response.data;
      }
      return [];
    } catch (error) {
      console.error('getPosts error:', error);
      return [];
    }
  },
  getPost: async (postId: string): Promise<Post> => {
    // First try to get from the posts list (Pinata-stored posts)
    try {
      const posts = await api.getPosts();
      const post = posts.find(p => 
        p.id === postId || 
        p.tokenId === postId || 
        p.fileCid === postId ||
        p.metadataCid === postId
      );
      if (post) {
        return post;
      }
    } catch (err) {
      console.error('Error fetching posts list:', err);
    }
    
    // Fallback to mint endpoint for on-chain tokens
    try {
      const response = await apiClient.get(`/mint/${postId}`);
      const data = response.data?.tokenInfo || response.data || {};
      return { fileCid: postId, ...data };
    } catch (err) {
      console.error('Error fetching from mint:', err);
      return { fileCid: postId };
    }
  },
  getUserPosts: async (wallet: string): Promise<Post[]> => {
    try {
      const response = await apiClient.get(`/mint/owner/${wallet}`);
      // Handle different response formats
      if (Array.isArray(response.data)) {
        return response.data;
      }
      if (response.data?.posts) {
        return response.data.posts;
      }
      return [];
    } catch {
      return [];
    }
  },
  getUserInvestments: async (wallet: string): Promise<Post[]> => {
    try {
      const response = await apiClient.get(`/invest/wallet/${wallet}`);
      return response.data?.data || response.data || [];
    } catch {
      return [];
    }
  },
  getUserRemixes: async (wallet: string): Promise<Post[]> => {
    try {
      const response = await apiClient.get(`/remix/user/${wallet}`);
      return response.data?.data || response.data || [];
    } catch {
      return [];
    }
  },
  getUserStats: async (wallet: string): Promise<UserStats> => {
    try {
      const response = await apiClient.get(`/upload/profile/${wallet}/stats`);
      return response.data?.data || response.data || {
        totalCreated: 0,
        totalInvested: 0,
        totalRemixes: 0,
        totalEarnings: '0',
      };
    } catch {
      return {
        totalCreated: 0,
        totalInvested: 0,
        totalRemixes: 0,
        totalEarnings: '0',
      };
    }
  },
  
  // AI
  generateLicense,
  analyzeContent,
  
  // Mint
  mintNFT,
  getTokenInfo,
  
  // Invest - record simple direct IP transfer investment
  invest: async (data: { tokenId: string; amount: string; buyer: string; txHash?: string }) => {
    const response = await apiClient.post('/invest/record', data);
    return response.data;
  },
  getInvestmentDetails,
  
  // Investment (new tokenized investment system)
  createInvestment: async (data: {
    ownerWallet: string;
    postCid: string;
    assetName: string;
    fractionBpsToSell: number;
    fundingGoalNativeWei: string;
    pricePerTokenWei: string;
  }): Promise<{
    fractionTokenAddress: string;
    fractionSaleAddress: string;
    fractionsCid: string;
    updatedMetadataCid: string;
    updatedPostsIndexCid: string;
    txHash: string;
  }> => {
    const response = await apiClient.post('/investments/create', data);
    return response.data;
  },
  
  buyFractionsData: async (data: {
    buyerWallet: string;
    saleAddress: string;
    amountTokens: number;
  }): Promise<{
    purchaseTxData: { to: string; value: string; data: string };
    valueWei: string;
    estimatedGas: string;
  }> => {
    const response = await apiClient.post('/investments/buy', data);
    return response.data;
  },
  
  getSaleInfo: async (saleAddress: string): Promise<{
    fractionTokenAddress: string;
    assetTokenId: number;
    assetName: string;
    pricePerTokenWei: string;
    seller: string;
    saleSupply: string;
    tokensSold: string;
    totalRaised: string;
    saleActive: boolean;
    fundingGoalWei: string;
    remainingTokens: string;
    investorCount: number;
    fundingProgressBps: number;
  }> => {
    const response = await apiClient.get(`/investments/sale/${saleAddress}`);
    return response.data?.data || response.data;
  },
  
  getPostFractions: async (postCid: string) => {
    const response = await apiClient.get(`/posts/${postCid}/fractions`);
    return response.data?.data || response.data;
  },
  
  getPostMetadata: async (postCid: string) => {
    const response = await apiClient.get(`/posts/${postCid}/metadata`);
    return response.data?.data || response.data;
  },
  
  checkAssetName: async (assetName: string): Promise<{ unique: boolean; conflictingPostCid?: string }> => {
    const response = await apiClient.get(`/investments/check-name/${encodeURIComponent(assetName)}`);
    return response.data;
  },
  
  generateAISummary: async (data: {
    assetName: string;
    description: string;
    fractionBpsToSell: number;
    fundingGoalNativeWei: string;
  }) => {
    const response = await apiClient.post('/investments/ai-summary', data);
    return response.data;
  },
  
  // Remix
  createRemix: async (data: { 
    parentTokenIds: number[]; 
    contentCID: string; 
    title: string; 
    creator: string;
    description?: string;
    teamMembers?: { wallet: string; shareBps: number; name?: string }[];
  }) => {
    const response = await apiClient.post('/remix', data);
    return response.data;
  },
  getRemixInfo,
  getRemixTree,
  
  // Payout
  distributeRevenue,
  getPendingWithdrawals,
  claimPending,
  getEarningsSummary,

  // ======= New Asset Token System (10,000 tokens per asset) =======

  // Create a new asset with 10,000 tokens (all minted to creator)
  createAssetToken: async (data: {
    assetName: string;
    valuation: string; // In IP (e.g., "100")
    creator: string;
    postCid?: string;
  }): Promise<{
    assetId: number;
    tokenAddress: string;
    tokenSymbol: string;
    tokenName: string;
    totalSupply: string;
    txHash: string;
  }> => {
    const response = await apiClient.post('/asset/create', data);
    return response.data?.data || response.data;
  },

  // Check asset name availability
  checkAssetTokenName: async (name: string): Promise<{
    name: string;
    available: boolean;
    generatedSymbol: string;
  }> => {
    const response = await apiClient.get(`/asset/check-name/${encodeURIComponent(name)}`);
    return response.data?.data || response.data;
  },

  // Get asset info by ID
  getAssetTokenInfo: async (assetId: number): Promise<{
    assetId: number;
    tokenAddress: string;
    assetName: string;
    tokenSymbol: string;
    creator: string;
    totalSupply: string;
    valuation: string;
    pricePerToken: string;
    totalInvested: string;
    investorCount: number;
    availableForSale: string;
  } | null> => {
    try {
      const response = await apiClient.get(`/asset/${assetId}`);
      return response.data?.data || response.data;
    } catch {
      return null;
    }
  },

  // Get asset info by token address
  getAssetByTokenAddress: async (tokenAddress: string) => {
    try {
      const response = await apiClient.get(`/asset/token/${tokenAddress}`);
      return response.data?.data || response.data;
    } catch {
      return null;
    }
  },

  // Prepare investment transaction (returns tx data for wallet to sign)
  prepareAssetInvestment: async (data: {
    assetId: number;
    investor: string;
    amountIP: string; // Amount in IP
  }): Promise<{
    txData: { to: string; data: string; value: string };
    expectedTokens: string;
    expectedOwnershipBps: number;
    assetInfo: {
      assetId: number;
      assetName: string;
      tokenSymbol: string;
      creator: string;
      valuation: string;
      pricePerToken: string;
      availableForSale: string;
    };
  }> => {
    const response = await apiClient.post('/asset/invest/prepare', data);
    return response.data?.data || response.data;
  },

  // Record investment after tx completes
  recordAssetInvestment: async (data: {
    assetId: number;
    investor: string;
    txHash: string;
  }): Promise<{
    tokensReceived: string;
    ownershipBps: number;
    ownershipPercent: string;
    txHash: string;
  }> => {
    const response = await apiClient.post('/asset/invest/record', data);
    return response.data?.data || response.data;
  },

  // Get user's investment portfolio (tokens they hold)
  getUserTokenPortfolio: async (wallet: string): Promise<{
    wallet: string;
    totalAssets: number;
    investments: {
      assetId: number;
      tokenAddress: string;
      assetName: string;
      tokenBalance: string;
      investedAmount: string;
      ownershipPercent: string;
      ownershipBps: number;
    }[];
  }> => {
    try {
      const response = await apiClient.get(`/user/${wallet}/investments`);
      return response.data?.data || { wallet, totalAssets: 0, investments: [] };
    } catch {
      return { wallet, totalAssets: 0, investments: [] };
    }
  },

  // Get user's created assets
  getUserCreatedAssets: async (wallet: string): Promise<{
    wallet: string;
    totalAssets: number;
    assets: {
      assetId: number;
      tokenAddress: string;
      assetName: string;
      tokenSymbol: string;
      creator: string;
      totalSupply: string;
      valuation: string;
      pricePerToken: string;
      totalInvested: string;
      investorCount: number;
      availableForSale: string;
    }[];
  }> => {
    try {
      const response = await apiClient.get(`/user/${wallet}/assets`);
      return response.data?.data || { wallet, totalAssets: 0, assets: [] };
    } catch {
      return { wallet, totalAssets: 0, assets: [] };
    }
  },

  // Get investor info for specific asset
  getInvestorAssetInfo: async (assetId: number, wallet: string): Promise<{
    balance: string;
    invested: string;
    ownershipBps: number;
    ownershipPercent: string;
  } | null> => {
    try {
      const response = await apiClient.get(`/asset/${assetId}/investor/${wallet}`);
      return response.data?.data || response.data;
    } catch {
      return null;
    }
  },

  // Get total assets count
  getAssetCount: async (): Promise<number> => {
    try {
      const response = await apiClient.get('/asset/count');
      return response.data?.data?.count || 0;
    } catch {
      return 0;
    }
  },
};

export default apiClient;
