import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ZodTypeAny } from 'zod';
import type { Role } from '../types/common.types';

/**
 * Contratos de los middlewares transversales que el Desarrollador debe implementar en src/shared/middlewares/.
 */

export interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export type RequestIdMiddleware = RequestHandler;
export type AuthenticateMiddleware = RequestHandler;
export type AuthorizeRolesMiddlewareFactory = (...allowedRoles: Role[]) => RequestHandler;
export type ValidateRequestMiddlewareFactory = (schemas: ValidationSchemas) => RequestHandler;
export type AuthRateLimiterMiddleware = RequestHandler;
export type GlobalErrorHandler = ErrorRequestHandler;
