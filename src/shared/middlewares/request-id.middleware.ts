import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { RequestIdMiddleware } from './middlewares.contracts';

export const requestIdMiddleware: RequestIdMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const incomingId = req.header('x-request-id')?.trim();
  const requestId = incomingId && incomingId.length > 0 ? incomingId : `req-${randomUUID()}`;

  req.id = requestId;
  res.setHeader('x-request-id', requestId);
  next();
};
