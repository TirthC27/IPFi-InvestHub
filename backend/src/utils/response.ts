import { Response } from 'express';

/**
 * Send success response
 */
export function sendSuccess<T>(res: Response, data: T, message?: string): void {
  res.json({
    success: true,
    message,
    data,
  });
}

/**
 * Send error response
 */
export function sendError(res: Response, error: string, status: number = 400): void {
  res.status(status).json({
    success: false,
    error,
  });
}

/**
 * Send paginated response
 */
export function sendPaginated<T>(
  res: Response,
  data: T[],
  total: number,
  page: number,
  limit: number
): void {
  res.json({
    success: true,
    data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasMore: page * limit < total,
    },
  });
}

export default {
  sendSuccess,
  sendError,
  sendPaginated,
};
