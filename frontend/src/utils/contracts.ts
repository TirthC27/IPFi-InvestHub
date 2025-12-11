import { ethers } from 'ethers';
import { CONTRACTS } from './wallet';

// ABI definitions (simplified)
export const CREW_NFT_ABI = [
  'function mint(address to, string contentCID, string licenseCID, string metadataCID, string tokenURI, tuple(address wallet, uint256 shareBps)[] teamMembers) returns (uint256)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'function getTokenInfo(uint256 tokenId) view returns (address creator, string contentCID, string licenseCID, string metadataCID, bytes32 storyIPAssetId, address paymentSplitter, address fractionToken, bool isRemixToken, uint256[] parents)',
  'function totalMinted() view returns (uint256)',
];

export const FRACTION_TOKEN_ABI = [
  'function buyTokens(uint256 amount) payable',
  'function balanceOf(address account) view returns (uint256)',
  'function getTokenInfo() view returns (uint256 tokenId, address nftContract, address creator, uint256 maxSupply, uint256 currentSupply, uint256 pricePerToken, uint256 fractionShareBps, bool salesActive, uint256 totalRaised)',
  'function claimDividend()',
  'function getClaimableDividend(address holder) view returns (uint256)',
];

export const PAYMENT_SPLITTER_ABI = [
  'function distribute()',
  'function claim()',
  'function getPendingWithdrawal(address wallet) view returns (uint256)',
  'function totalRevenue() view returns (uint256)',
];

/**
 * Get provider from window.ethereum
 */
export function getProvider(): ethers.BrowserProvider | null {
  if (typeof window !== 'undefined' && window.ethereum) {
    return new ethers.BrowserProvider(window.ethereum);
  }
  return null;
}

/**
 * Get signer from provider
 */
export async function getSigner(): Promise<ethers.JsonRpcSigner | null> {
  const provider = getProvider();
  if (!provider) return null;
  return await provider.getSigner();
}

/**
 * Get CrewNFT contract instance
 */
export async function getCrewNFTContract(): Promise<ethers.Contract | null> {
  const signer = await getSigner();
  if (!signer || !CONTRACTS.crewNFT) return null;
  return new ethers.Contract(CONTRACTS.crewNFT, CREW_NFT_ABI, signer);
}

/**
 * Get FractionToken contract instance
 */
export async function getFractionTokenContract(address: string): Promise<ethers.Contract | null> {
  const signer = await getSigner();
  if (!signer) return null;
  return new ethers.Contract(address, FRACTION_TOKEN_ABI, signer);
}

/**
 * Get PaymentSplitter contract instance
 */
export async function getPaymentSplitterContract(address: string): Promise<ethers.Contract | null> {
  const signer = await getSigner();
  if (!signer) return null;
  return new ethers.Contract(address, PAYMENT_SPLITTER_ABI, signer);
}

/**
 * Format IP token value (Story Protocol native token)
 */
export function formatIP(value: bigint | string, decimals: number = 4): string {
  const formatted = ethers.formatEther(value);
  const num = parseFloat(formatted);
  return num.toFixed(decimals);
}

// Alias for backwards compatibility
export const formatEth = formatIP;

/**
 * Parse IP token value
 */
export function parseIP(value: string): bigint {
  return ethers.parseEther(value);
}

// Alias for backwards compatibility
export const parseEth = parseIP;

/**
 * Shorten address
 */
export function shortenAddress(address: string, chars: number = 4): string {
  if (!address) return '';
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

/**
 * Format basis points to percentage
 */
export function bpsToPercent(bps: number): number {
  return bps / 100;
}

/**
 * Format percentage to basis points
 */
export function percentToBps(percent: number): number {
  return Math.round(percent * 100);
}

export default {
  getProvider,
  getSigner,
  getCrewNFTContract,
  getFractionTokenContract,
  getPaymentSplitterContract,
  formatIP,
  formatEth,
  parseIP,
  parseEth,
  shortenAddress,
  bpsToPercent,
  percentToBps,
};
