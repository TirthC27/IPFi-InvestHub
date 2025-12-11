const PINATA_GATEWAY = import.meta.env.VITE_PINATA_GATEWAY || 'https://gateway.pinata.cloud/ipfs';

/**
 * Get IPFS URL from CID
 */
export function getIpfsUrl(cid: string): string {
  if (!cid) return '';
  if (cid.startsWith('ipfs://')) {
    return `${PINATA_GATEWAY}/${cid.replace('ipfs://', '')}`;
  }
  if (cid.startsWith('http')) {
    return cid;
  }
  return `${PINATA_GATEWAY}/${cid}`;
}

/**
 * Get IPFS URI from CID
 */
export function getIpfsUri(cid: string): string {
  if (cid.startsWith('ipfs://')) {
    return cid;
  }
  return `ipfs://${cid}`;
}

/**
 * Extract CID from URL or URI
 */
export function extractCid(urlOrUri: string): string {
  if (urlOrUri.startsWith('ipfs://')) {
    return urlOrUri.replace('ipfs://', '');
  }
  const match = urlOrUri.match(/\/ipfs\/([a-zA-Z0-9]+)/);
  return match ? match[1] : urlOrUri;
}

/**
 * Check if string is a valid IPFS CID
 */
export function isValidCid(cid: string): boolean {
  return /^(Qm[a-zA-Z0-9]{44}|ba[a-zA-Z0-9]+)$/.test(cid);
}

/**
 * Format file size
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default {
  getIpfsUrl,
  getIpfsUri,
  extractCid,
  isValidCid,
  formatFileSize,
};
