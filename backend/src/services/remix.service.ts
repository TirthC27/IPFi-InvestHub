import { blockchainService, TeamMember } from './blockchain.service';
import pinataService from './pinata.service';
import aiService from './ai.service';

// Remix creation input
export interface RemixInput {
  parentTokenIds: number[];
  contentCID: string;
  title: string;
  description: string;
  creator: string;
  teamMembers: TeamMember[];
  customParentShares?: number[]; // If not provided, use parent license defaults
}

// Remix info output
export interface RemixInfo {
  tokenId: number;
  parentTokenIds: number[];
  parentShares: { tokenId: number; shareBps: number }[];
  totalParentShare: number;
  storyDerivativeId?: string;
}

class RemixService {
  // Create a remix/derivative of existing content
  async createRemix(input: RemixInput): Promise<{
    tokenId: number;
    txHash: string;
    licenseCID: string;
    metadataCID: string;
  }> {
    // Get parent info to determine remix shares
    const parentInfos = await Promise.all(
      input.parentTokenIds.map((id) => blockchainService.getTokenInfo(id))
    );

    // Determine parent shares
    let parentShares: number[] = [];
    if (input.customParentShares && input.customParentShares.length === input.parentTokenIds.length) {
      parentShares = input.customParentShares;
    } else {
      // Use default share for each parent (would typically come from parent's license)
      parentShares = input.parentTokenIds.map(() => 1500); // 15% default
    }

    // Generate license for remix
    const license = await aiService.generateLicense(
      'remix',
      input.title,
      input.description,
      {
        allowRemix: true,
        allowCommercial: false,
        requireCredit: true,
        remixSharePercent: 15,
      }
    );

    // Save license to Pinata
    const licenseResult = await pinataService.saveLicense(
      `remix_${Date.now()}`,
      {
        remixAllowed: license.machineReadable.remixAllowed,
        creditRequired: license.machineReadable.creditRequired,
        commercialAllowed: license.machineReadable.commercialAllowed,
        remixShareBps: license.machineReadable.remixShareBps,
        platformFeeBps: license.machineReadable.platformFeeBps,
        humanReadable: license.humanReadable,
      }
    );

    // Save metadata to Pinata
    const metadataResult = await pinataService.savePostMetadata(
      `remix_${Date.now()}`,
      {
        contentCID: input.contentCID,
        licenseCID: licenseResult.cid,
        title: input.title,
        description: input.description,
        contentType: 'remix',
        creator: input.creator,
        teamMembers: input.teamMembers,
        investmentEnabled: false,
        remixEnabled: true,
      }
    );

    // Generate token URI
    const tokenURI = pinataService.getIpfsUrl(metadataResult.cid);

    // Mint remix NFT
    const mintResult = await blockchainService.mintRemixNFT(
      input.creator,
      input.contentCID,
      licenseResult.cid,
      metadataResult.cid,
      tokenURI,
      input.teamMembers,
      input.parentTokenIds
    );

    // Register remix relationships
    await blockchainService.registerRemix(
      mintResult.tokenId,
      input.parentTokenIds,
      parentShares
    );

    // Update remix graph on Pinata
    await pinataService.updateRemixGraph(
      mintResult.tokenId,
      input.parentTokenIds,
      `remix_${Date.now()}`,
      input.creator,
      parentShares
    );

    // Save remix data
    await pinataService.saveRemixData(mintResult.tokenId, {
      parentTokenIds: input.parentTokenIds,
      parentSharesBps: parentShares,
    });

    return {
      tokenId: mintResult.tokenId,
      txHash: mintResult.txHash,
      licenseCID: licenseResult.cid,
      metadataCID: metadataResult.cid,
    };
  }

  // Get remix info for a token
  async getRemixInfo(tokenId: number): Promise<RemixInfo | null> {
    const isRemix = await this.isRemix(tokenId);
    if (!isRemix) {
      return null;
    }

    const relations = await blockchainService.getRemixRelations(tokenId);
    const tokenInfo = await blockchainService.getTokenInfo(tokenId);

    if (!tokenInfo) {
      return null;
    }

    return {
      tokenId,
      parentTokenIds: tokenInfo.parentTokenIds,
      parentShares: relations.parents,
      totalParentShare: relations.totalParentShare,
      storyDerivativeId: tokenInfo.storyIPAssetId || undefined,
    };
  }

  // Check if a token is a remix
  async isRemix(tokenId: number): Promise<boolean> {
    const tokenInfo = await blockchainService.getTokenInfo(tokenId);
    return tokenInfo?.isRemix || false;
  }

  // Get all remixes of a parent token
  async getRemixesOf(parentTokenId: number): Promise<number[]> {
    // This would be retrieved from RemixLinker contract
    const tokenInfo = await blockchainService.getTokenInfo(parentTokenId);
    // We would need to add a getChildren function to blockchain service
    return []; // Would be populated with actual children
  }

  // Get full remix tree for a token
  async getRemixTree(tokenId: number): Promise<{
    ancestors: number[];
    descendants: number[];
    totalRemixes: number;
  }> {
    // This would build the full tree by traversing relationships
    const tokenInfo = await blockchainService.getTokenInfo(tokenId);

    // Get ancestors (parents of parents...)
    const ancestors: number[] = [];
    const visited = new Set<number>();
    const queue = tokenInfo?.parentTokenIds ? [...tokenInfo.parentTokenIds] : [];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (!visited.has(current)) {
        visited.add(current);
        ancestors.push(current);

        const parentInfo = await blockchainService.getTokenInfo(current);
        if (parentInfo?.parentTokenIds) {
          queue.push(...parentInfo.parentTokenIds);
        }
      }
    }

    // Descendants would require indexing/event listening
    // For now return empty array
    const descendants: number[] = [];

    return {
      ancestors,
      descendants,
      totalRemixes: ancestors.length + descendants.length,
    };
  }

  // Calculate revenue distribution for a remix
  async calculateRemixRevenue(
    tokenId: number,
    revenue: bigint
  ): Promise<{
    parentDistributions: { tokenId: number; amount: string }[];
    remainingForCreator: string;
    platformFee: string;
  }> {
    const relations = await blockchainService.getRemixRelations(tokenId);
    const platformFee = await blockchainService.getPlatformFee(revenue);

    const afterPlatformFee = revenue - platformFee;
    const parentDistributions: { tokenId: number; amount: string }[] = [];
    let totalParentAmount = BigInt(0);

    for (const parent of relations.parents) {
      if (parent.active) {
        const amount = (afterPlatformFee * BigInt(parent.shareBps)) / BigInt(10000);
        parentDistributions.push({
          tokenId: parent.tokenId,
          amount: amount.toString(),
        });
        totalParentAmount += amount;
      }
    }

    const remainingForCreator = afterPlatformFee - totalParentAmount;

    return {
      parentDistributions,
      remainingForCreator: remainingForCreator.toString(),
      platformFee: platformFee.toString(),
    };
  }

  // Suggest fair remix share based on content analysis
  async suggestRemixShare(
    originalTokenId: number,
    remixTitle: string,
    remixDescription: string
  ): Promise<{
    suggestedShareBps: number;
    reasoning: string;
  }> {
    const originalInfo = await blockchainService.getTokenInfo(originalTokenId);
    
    // Get original metadata from Pinata
    let originalTitle = 'Original Content';
    let originalDescription = '';
    
    if (originalInfo) {
      try {
        const metadata = await pinataService.getContent<any>(originalInfo.metadataCID);
        originalTitle = metadata.title || originalTitle;
        originalDescription = metadata.description || originalDescription;
      } catch {
        // Use defaults
      }
    }

    return aiService.suggestRemixShare(
      originalTitle,
      originalDescription,
      remixTitle,
      remixDescription
    );
  }
}

export const remixService = new RemixService();
export default remixService;
