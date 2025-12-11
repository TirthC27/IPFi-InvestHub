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
  getPost: async (tokenId: string): Promise<Post> => {
    const response = await apiClient.get(`/mint/${tokenId}`);
    return response.data?.tokenInfo || response.data || {};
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
  
  // Invest
  invest: async (data: { tokenId: string; amount: string; buyer: string }) => {
    const response = await apiClient.post('/invest/buy', data);
    return response.data;
  },
  getInvestmentDetails,
  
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
};

export default apiClient;
