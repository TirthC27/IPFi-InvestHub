import axios from 'axios';
import FormData from 'form-data';
import { pinataConfig, pinataJwtApi } from '../config/pinata';
import { v4 as uuidv4 } from 'uuid';

// Pinata file structure types
export interface UserProfile {
  wallet: string;
  username?: string;
  avatar?: string;
  bio?: string;
  createdAt: string;
  updatedAt: string;
  totalPosts: number;
  totalEarnings: string;
}

export interface PostMetadata {
  id: string;
  contentCID: string;
  licenseCID: string;
  thumbnailCID?: string;
  title: string;
  description: string;
  contentType: string;
  creator: string;
  teamMembers: { wallet: string; shareBps: number; name?: string }[];
  investmentEnabled: boolean;
  remixEnabled: boolean;
  tokenId?: number;
  storyIPAssetId?: string;
  paymentSplitter?: string;
  fractionToken?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LicenseData {
  id: string;
  postId: string;
  remixAllowed: boolean;
  creditRequired: boolean;
  commercialAllowed: boolean;
  remixShareBps: number;
  platformFeeBps: number;
  humanReadable: string;
  createdAt: string;
}

export interface FractionData {
  tokenId: number;
  fractionTokenAddress: string;
  totalSupply: string;
  pricePerToken: string;
  fractionShareBps: number;
  holders: { wallet: string; balance: string }[];
  updatedAt: string;
}

export interface RemixData {
  childTokenId: number;
  parentTokenIds: number[];
  parentSharesBps: number[];
  storyDerivativeId?: string;
  createdAt: string;
}

export interface GlobalIndex {
  posts: { id: string; cid: string; tokenId?: number; creator: string; createdAt: string }[];
  totalCount: number;
  lastUpdated: string;
}

export interface UsersIndex {
  users: { wallet: string; profileCID: string; joinedAt: string }[];
  totalCount: number;
  lastUpdated: string;
}

export interface RemixGraph {
  nodes: { tokenId: number; postId: string; creator: string }[];
  edges: { from: number; to: number; shareBps: number }[];
  lastUpdated: string;
}

class PinataService {
  private gateway: string;

  constructor() {
    this.gateway = pinataConfig.gateway;
  }

  // Upload file to Pinata
  async uploadFile(
    fileBuffer: Buffer,
    fileName: string,
    mimeType: string,
    metadata?: { name?: string; keyvalues?: Record<string, string> }
  ): Promise<{ cid: string; url: string }> {
    const formData = new FormData();
    formData.append('file', fileBuffer, {
      filename: fileName,
      contentType: mimeType,
    });

    if (metadata) {
      formData.append(
        'pinataMetadata',
        JSON.stringify({
          name: metadata.name || fileName,
          keyvalues: metadata.keyvalues || {},
        })
      );
    }

    const response = await pinataJwtApi.post('/pinning/pinFileToIPFS', formData, {
      headers: {
        ...formData.getHeaders(),
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    });

    const cid = response.data.IpfsHash;
    return {
      cid,
      url: `${this.gateway}/${cid}`,
    };
  }

  // Upload JSON to Pinata
  async uploadJson(
    data: any,
    name: string,
    keyvalues?: Record<string, string>
  ): Promise<{ cid: string; url: string }> {
    const response = await pinataJwtApi.post('/pinning/pinJSONToIPFS', {
      pinataContent: data,
      pinataMetadata: {
        name,
        keyvalues: keyvalues || {},
      },
    });

    const cid = response.data.IpfsHash;
    return {
      cid,
      url: `${this.gateway}/${cid}`,
    };
  }

  // Get content from IPFS by CID
  async getContent<T>(cid: string): Promise<T> {
    const response = await axios.get(`${this.gateway}/${cid}`);
    return response.data as T;
  }

  // Create or update user profile
  async saveUserProfile(wallet: string, profile: Partial<UserProfile>): Promise<{ cid: string }> {
    const fullProfile: UserProfile = {
      wallet,
      username: profile.username || '',
      avatar: profile.avatar || '',
      bio: profile.bio || '',
      createdAt: profile.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      totalPosts: profile.totalPosts || 0,
      totalEarnings: profile.totalEarnings || '0',
    };

    const result = await this.uploadJson(fullProfile, `profile_${wallet}`, {
      type: 'user_profile',
      wallet,
    });

    return { cid: result.cid };
  }

  // Save post metadata
  async savePostMetadata(
    postId: string,
    metadata: Omit<PostMetadata, 'id' | 'createdAt' | 'updatedAt'>
  ): Promise<{ cid: string }> {
    const fullMetadata: PostMetadata = {
      id: postId,
      ...metadata,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const result = await this.uploadJson(fullMetadata, `metadata_${postId}`, {
      type: 'post_metadata',
      postId,
      creator: metadata.creator,
    });

    return { cid: result.cid };
  }

  // Save license data
  async saveLicense(
    postId: string,
    license: Omit<LicenseData, 'id' | 'postId' | 'createdAt'>
  ): Promise<{ cid: string }> {
    const fullLicense: LicenseData = {
      id: uuidv4(),
      postId,
      ...license,
      createdAt: new Date().toISOString(),
    };

    const result = await this.uploadJson(fullLicense, `license_${postId}`, {
      type: 'license',
      postId,
    });

    return { cid: result.cid };
  }

  // Save fraction data
  async saveFractionData(tokenId: number, data: Omit<FractionData, 'tokenId' | 'updatedAt'>): Promise<{ cid: string }> {
    const fullData: FractionData = {
      tokenId,
      ...data,
      updatedAt: new Date().toISOString(),
    };

    const result = await this.uploadJson(fullData, `fractions_${tokenId}`, {
      type: 'fractions',
      tokenId: tokenId.toString(),
    });

    return { cid: result.cid };
  }

  // Save remix data
  async saveRemixData(childTokenId: number, data: Omit<RemixData, 'childTokenId' | 'createdAt'>): Promise<{ cid: string }> {
    const fullData: RemixData = {
      childTokenId,
      ...data,
      createdAt: new Date().toISOString(),
    };

    const result = await this.uploadJson(fullData, `remix_${childTokenId}`, {
      type: 'remix',
      childTokenId: childTokenId.toString(),
    });

    return { cid: result.cid };
  }

  // Update global posts index
  async updatePostsIndex(
    newPost: { id: string; cid: string; tokenId?: number; creator: string }
  ): Promise<{ cid: string }> {
    let currentIndex: GlobalIndex;

    try {
      // Try to get current index (you would need to track the latest CID)
      currentIndex = {
        posts: [],
        totalCount: 0,
        lastUpdated: new Date().toISOString(),
      };
    } catch {
      currentIndex = {
        posts: [],
        totalCount: 0,
        lastUpdated: new Date().toISOString(),
      };
    }

    currentIndex.posts.unshift({
      ...newPost,
      createdAt: new Date().toISOString(),
    });
    currentIndex.totalCount = currentIndex.posts.length;
    currentIndex.lastUpdated = new Date().toISOString();

    const result = await this.uploadJson(currentIndex, 'posts_index', {
      type: 'global_index',
    });

    return { cid: result.cid };
  }

  // Update users index
  async updateUsersIndex(wallet: string, profileCID: string): Promise<{ cid: string }> {
    let currentIndex: UsersIndex;

    try {
      currentIndex = {
        users: [],
        totalCount: 0,
        lastUpdated: new Date().toISOString(),
      };
    } catch {
      currentIndex = {
        users: [],
        totalCount: 0,
        lastUpdated: new Date().toISOString(),
      };
    }

    // Check if user already exists
    const existingIndex = currentIndex.users.findIndex((u) => u.wallet === wallet);
    if (existingIndex >= 0) {
      currentIndex.users[existingIndex].profileCID = profileCID;
    } else {
      currentIndex.users.push({
        wallet,
        profileCID,
        joinedAt: new Date().toISOString(),
      });
    }

    currentIndex.totalCount = currentIndex.users.length;
    currentIndex.lastUpdated = new Date().toISOString();

    const result = await this.uploadJson(currentIndex, 'users_index', {
      type: 'users_index',
    });

    return { cid: result.cid };
  }

  // Update remix graph
  async updateRemixGraph(
    childTokenId: number,
    parentTokenIds: number[],
    postId: string,
    creator: string,
    sharesBps: number[]
  ): Promise<{ cid: string }> {
    let currentGraph: RemixGraph;

    try {
      currentGraph = {
        nodes: [],
        edges: [],
        lastUpdated: new Date().toISOString(),
      };
    } catch {
      currentGraph = {
        nodes: [],
        edges: [],
        lastUpdated: new Date().toISOString(),
      };
    }

    // Add new node
    if (!currentGraph.nodes.find((n) => n.tokenId === childTokenId)) {
      currentGraph.nodes.push({
        tokenId: childTokenId,
        postId,
        creator,
      });
    }

    // Add edges
    parentTokenIds.forEach((parentId, index) => {
      currentGraph.edges.push({
        from: parentId,
        to: childTokenId,
        shareBps: sharesBps[index] || 1500,
      });
    });

    currentGraph.lastUpdated = new Date().toISOString();

    const result = await this.uploadJson(currentGraph, 'remix_graph', {
      type: 'remix_graph',
    });

    return { cid: result.cid };
  }

  // Get IPFS URL for a CID
  getIpfsUrl(cid: string): string {
    return `${this.gateway}/${cid}`;
  }

  // Unpin content (for cleanup/updates)
  async unpin(cid: string): Promise<void> {
    await pinataJwtApi.delete(`/pinning/unpin/${cid}`);
  }

  // List pins with filters
  async listPins(filters?: {
    status?: 'pinned' | 'unpinned' | 'all';
    metadata?: { keyvalues?: Record<string, { value: string; op: string }> };
    pageLimit?: number;
  }): Promise<{ rows: any[]; count: number }> {
    const params: any = {
      status: filters?.status || 'pinned',
      pageLimit: filters?.pageLimit || 1000
    };

    if (filters?.metadata) {
      params.metadata = JSON.stringify(filters.metadata);
    }

    const response = await pinataJwtApi.get('/data/pinList', { params });
    return {
      rows: response.data.rows || [],
      count: response.data.count || 0
    };
  }
  
  // Update JSON content (pin new and return new CID)
  async updateJson(
    newData: any,
    name: string,
    keyvalues?: Record<string, string>
  ): Promise<{ cid: string; url: string }> {
    // Simply pin the new JSON (immutable storage pattern)
    return this.uploadJson(newData, name, keyvalues);
  }
  
  // Save fractions.json for an asset
  async saveFractionsJson(
    postId: string,
    fractions: {
      fractionTokenAddress: string;
      fractionSaleAddress: string;
      totalSupply: number;
      fractionBpsToSell: number;
      pricePerTokenWei: string;
      fundingGoalNativeWei: string;
      totalRaisedNativeWei: string;
      investors: { address: string; amountNativeWei: string; fractionsBought: number; txHash: string; timestamp: string }[];
    }
  ): Promise<{ cid: string }> {
    const data = {
      ...fractions,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    const result = await this.uploadJson(data, `fractions_${postId}`, {
      type: 'fractions',
      postId
    });
    
    return { cid: result.cid };
  }
  
  // Update fractions.json with new investor
  async addInvestorToFractions(
    currentFractionsCid: string,
    investor: { address: string; amountNativeWei: string; fractionsBought: number; txHash: string }
  ): Promise<{ cid: string }> {
    // Get current fractions data
    const currentData = await this.getContent<any>(currentFractionsCid);
    
    // Add investor
    if (!currentData.investors) {
      currentData.investors = [];
    }
    
    currentData.investors.push({
      ...investor,
      timestamp: new Date().toISOString()
    });
    
    // Update totals
    const newTotal = BigInt(currentData.totalRaisedNativeWei || '0') + BigInt(investor.amountNativeWei);
    currentData.totalRaisedNativeWei = newTotal.toString();
    currentData.updatedAt = new Date().toISOString();
    
    // Pin updated fractions
    const result = await this.uploadJson(currentData, `fractions_updated`, {
      type: 'fractions',
      version: Date.now().toString()
    });
    
    return { cid: result.cid };
  }
}

export const pinataService = new PinataService();
export default pinataService;
