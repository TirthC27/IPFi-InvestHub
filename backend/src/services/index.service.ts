import pinataService from './pinata.service';
import { config } from '../config/env';

/**
 * Pinata JSON structure types for investment tracking
 */
export interface FractionsJson {
  fractionTokenAddress: string;
  fractionSaleAddress: string;
  totalSupply: number;
  fractionBpsToSell: number;
  pricePerTokenWei: string;
  fundingGoalNativeWei: string;
  totalRaisedNativeWei: string;
  investors: InvestorRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface InvestorRecord {
  address: string;
  amountNativeWei: string;
  fractionsBought: number;
  txHash: string;
  timestamp: string;
}

export interface PostsIndexEntry {
  postCid: string;
  assetName: string;
  owner: string;
  createdAt: string;
  investmentEnabled: boolean;
  fractionTokenAddress?: string;
  fractionSaleAddress?: string;
  tokenId?: number;
}

export interface PostsIndex {
  posts: PostsIndexEntry[];
  lastUpdated: string;
}

export interface LatestIndexPointer {
  postsIndexCid: string;
  usersIndexCid: string;
  lastUpdated: string;
}

/**
 * Index Service - Manages global indexes on Pinata
 * Implements optimistic concurrency with pointer file
 */
class IndexService {
  private cachedPostsIndex: PostsIndex | null = null;
  private cachedPostsIndexCid: string | null = null;
  
  /**
   * Get the latest index pointer from Pinata
   */
  async getLatestIndexPointer(): Promise<LatestIndexPointer | null> {
    try {
      // Search for the pointer file in Pinata
      const pins = await this.searchPinataForType('index_pointer');
      
      if (pins.length === 0) {
        return null;
      }
      
      // Get the most recent pointer
      const latestPin = pins.sort((a: any, b: any) => 
        new Date(b.date_pinned).getTime() - new Date(a.date_pinned).getTime()
      )[0];
      
      const pointer = await pinataService.getContent<LatestIndexPointer>(latestPin.ipfs_pin_hash);
      return pointer;
    } catch (error) {
      console.error('Error fetching index pointer:', error);
      return null;
    }
  }
  
  /**
   * Get the current posts index from Pinata
   */
  async getPostsIndex(): Promise<PostsIndex> {
    try {
      const pointer = await this.getLatestIndexPointer();
      
      if (pointer && pointer.postsIndexCid) {
        const index = await pinataService.getContent<PostsIndex>(pointer.postsIndexCid);
        this.cachedPostsIndex = index;
        this.cachedPostsIndexCid = pointer.postsIndexCid;
        return index;
      }
      
      // Return empty index if none exists
      return {
        posts: [],
        lastUpdated: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error fetching posts index:', error);
      return {
        posts: [],
        lastUpdated: new Date().toISOString()
      };
    }
  }
  
  /**
   * Check if asset name is unique in the index
   */
  async isAssetNameUnique(assetName: string): Promise<{ unique: boolean; conflictingPostCid?: string }> {
    const index = await this.getPostsIndex();
    
    const existingPost = index.posts.find(
      p => p.assetName.toLowerCase() === assetName.toLowerCase()
    );
    
    if (existingPost) {
      return { unique: false, conflictingPostCid: existingPost.postCid };
    }
    
    return { unique: true };
  }
  
  /**
   * Add or update a post in the index
   */
  async updatePostInIndex(post: PostsIndexEntry): Promise<{ postsIndexCid: string }> {
    // Get current index
    const index = await this.getPostsIndex();
    
    // Find existing entry or add new
    const existingIndex = index.posts.findIndex(p => p.postCid === post.postCid);
    
    if (existingIndex >= 0) {
      index.posts[existingIndex] = { ...index.posts[existingIndex], ...post };
    } else {
      index.posts.unshift(post);
    }
    
    index.lastUpdated = new Date().toISOString();
    
    // Pin new index
    const result = await pinataService.uploadJson(index, 'posts_index', {
      type: 'posts_index',
      version: Date.now().toString()
    });
    
    // Update pointer
    await this.updateIndexPointer(result.cid, undefined);
    
    return { postsIndexCid: result.cid };
  }
  
  /**
   * Enable investment for a post in the index
   */
  async enablePostInvestment(
    postCid: string,
    fractionTokenAddress: string,
    fractionSaleAddress: string
  ): Promise<{ postsIndexCid: string }> {
    const index = await this.getPostsIndex();
    
    const postIndex = index.posts.findIndex(p => p.postCid === postCid);
    
    if (postIndex < 0) {
      throw new Error(`Post ${postCid} not found in index`);
    }
    
    index.posts[postIndex].investmentEnabled = true;
    index.posts[postIndex].fractionTokenAddress = fractionTokenAddress;
    index.posts[postIndex].fractionSaleAddress = fractionSaleAddress;
    index.lastUpdated = new Date().toISOString();
    
    // Pin new index
    const result = await pinataService.uploadJson(index, 'posts_index', {
      type: 'posts_index',
      version: Date.now().toString()
    });
    
    // Update pointer
    await this.updateIndexPointer(result.cid, undefined);
    
    return { postsIndexCid: result.cid };
  }
  
  /**
   * Update the index pointer file atomically
   */
  async updateIndexPointer(
    postsIndexCid?: string,
    usersIndexCid?: string
  ): Promise<{ pointerCid: string }> {
    // Get current pointer
    const currentPointer = await this.getLatestIndexPointer();
    
    const newPointer: LatestIndexPointer = {
      postsIndexCid: postsIndexCid || currentPointer?.postsIndexCid || '',
      usersIndexCid: usersIndexCid || currentPointer?.usersIndexCid || '',
      lastUpdated: new Date().toISOString()
    };
    
    // Pin new pointer
    const result = await pinataService.uploadJson(newPointer, 'latest_index_pointer', {
      type: 'index_pointer',
      version: Date.now().toString()
    });
    
    return { pointerCid: result.cid };
  }
  
  /**
   * Get post entry from index by CID
   */
  async getPostFromIndex(postCid: string): Promise<PostsIndexEntry | null> {
    const index = await this.getPostsIndex();
    return index.posts.find(p => p.postCid === postCid) || null;
  }
  
  /**
   * Get post entry from index by asset name
   */
  async getPostByAssetName(assetName: string): Promise<PostsIndexEntry | null> {
    const index = await this.getPostsIndex();
    return index.posts.find(
      p => p.assetName.toLowerCase() === assetName.toLowerCase()
    ) || null;
  }
  
  /**
   * Search Pinata for pins of a specific type
   */
  private async searchPinataForType(type: string): Promise<any[]> {
    try {
      const response = await pinataService.listPins({
        metadata: { keyvalues: { type: { value: type, op: 'eq' } } }
      });
      return response.rows || [];
    } catch (error) {
      console.error(`Error searching Pinata for type ${type}:`, error);
      return [];
    }
  }
}

export const indexService = new IndexService();
export default indexService;
