import type { NextFunction, Request, Response } from 'express';
import { logger } from '../../config/logger';
import { AppError } from '../errors/app-error';
import type { ApiErrorResponse } from '../types/common.types';
import type { GlobalErrorHandler } from './middlewares.contracts';

interface JsonBodyParserError extends SyntaxError {
  status?: number;
  type?: string;
}

function isMalformedJsonError(err: unknown): err is JsonBodyParserError {
  if (!(err instanceof SyntaxError)) {
    return false;
  }
  const maybeBodyErr = err as JsonBodyParserError;
  return maybeBodyErr.status === 400 || maybeBodyErr.type === 'entity.parse.failed';
}

function isPayloadTooLargeError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const record = err as { status?: unknown; type?: unknown };
  return record.status === 413 || record.type === 'entity.too.large';
}

export const errorHandler: GlobalErrorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  const traceId = typeof req.id === 'string' && req.id.length > 0 ? req.id : 'unknown';

  if (err instanceof AppError) {
    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details && err.details.length > 0 ? { details: err.details } : {}),
        traceId,
      },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (isMalformedJsonError(err)) {
    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: 'Cuerpo JSON malformado',
        traceId,
      },
    };
    res.status(400).json(body);
    return;
  }

  if (isPayloadTooLargeError(err)) {
    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: 'BAD_REQUEST',
        message: 'El tamaño del cuerpo excede el límite permitido',
        traceId,
      },
    };
    res.status(413).json(body);
    return;
  }

  logger.error({ err, traceId }, 'Unhandled error in Express pipeline');

  const body: ApiErrorResponse = {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Error interno del servidor',
      traceId,
    },
  };
  res.status(500).json(body);
};
