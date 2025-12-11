// CID utility functions

/**
 * Validate IPFS CID format
 */
export function isValidCID(cid: string): boolean {
  // Basic CID validation - CIDv0 (Qm...) or CIDv1 (ba...)
  return /^(Qm[a-zA-Z0-9]{44}|ba[a-zA-Z0-9]+)$/.test(cid);
}

/**
 * Format CID to IPFS URL
 */
export function cidToUrl(cid: string, gateway?: string): string {
  const baseGateway = gateway || 'https://gateway.pinata.cloud/ipfs';
  return `${baseGateway}/${cid}`;
}

/**
 * Format CID to ipfs:// URI
 */
export function cidToUri(cid: string): string {
  return `ipfs://${cid}`;
}

/**
 * Extract CID from IPFS URL
 */
export function urlToCid(url: string): string | null {
  const match = url.match(/\/ipfs\/([a-zA-Z0-9]+)/);
  return match ? match[1] : null;
}

/**
 * Extract CID from ipfs:// URI
 */
export function uriToCid(uri: string): string | null {
  if (uri.startsWith('ipfs://')) {
    return uri.replace('ipfs://', '');
  }
  return null;
}

export default {
  isValidCID,
  cidToUrl,
  cidToUri,
  urlToCid,
  uriToCid,
};
