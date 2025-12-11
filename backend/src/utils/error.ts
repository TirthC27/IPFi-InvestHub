/**
 * Custom error class for API errors
 */
export class APIError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number = 400, code?: string) {
    super(message);
    this.name = 'APIError';
    this.status = status;
    this.code = code;
  }
}

/**
 * Custom error for validation errors
 */
export class ValidationError extends APIError {
  constructor(message: string) {
    super(message, 400, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

/**
 * Custom error for not found errors
 */
export class NotFoundError extends APIError {
  constructor(resource: string) {
    super(`${resource} not found`, 404, 'NOT_FOUND');
    this.name = 'NotFoundError';
  }
}

/**
 * Custom error for blockchain errors
 */
export class BlockchainError extends APIError {
  txHash?: string;

  constructor(message: string, txHash?: string) {
    super(message, 500, 'BLOCKCHAIN_ERROR');
    this.name = 'BlockchainError';
    this.txHash = txHash;
  }
}

/**
 * Custom error for IPFS errors
 */
export class IPFSError extends APIError {
  cid?: string;

  constructor(message: string, cid?: string) {
    super(message, 500, 'IPFS_ERROR');
    this.name = 'IPFSError';
    this.cid = cid;
  }
}

/**
 * Handle async errors in express routes
 */
export function asyncHandler(fn: Function) {
  return (req: any, res: any, next: any) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export default {
  APIError,
  ValidationError,
  NotFoundError,
  BlockchainError,
  IPFSError,
  asyncHandler,
};
