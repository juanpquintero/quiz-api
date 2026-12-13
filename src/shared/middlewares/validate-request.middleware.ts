import type { NextFunction, Request, Response } from 'express';
import type { ZodIssue } from 'zod';
import { ValidationError } from '../errors/app-error';
import type { ErrorDetail } from '../types/common.types';
import type { ValidateRequestMiddlewareFactory, ValidationSchemas } from './middlewares.contracts';

function mapZodIssues(target: 'body' | 'query' | 'params', issues: ZodIssue[]): ErrorDetail[] {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join('.') : target,
    issue: issue.message,
  }));
}

export const validateRequest: ValidateRequestMiddlewareFactory = (schemas: ValidationSchemas) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const details: ErrorDetail[] = [];

    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params);
      if (!parsed.success) {
        details.push(...mapZodIssues('params', parsed.error.issues));
      } else {
        req.params = parsed.data as Request['params'];
      }
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query);
      if (!parsed.success) {
        details.push(...mapZodIssues('query', parsed.error.issues));
      } else {
        req.query = parsed.data as Request['query'];
      }
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body);
      if (!parsed.success) {
        details.push(...mapZodIssues('body', parsed.error.issues));
      } else {
        req.body = parsed.data;
      }
    }

    if (details.length > 0) {
      next(new ValidationError('Los datos enviados no cumplen con el esquema requerido', details));
      return;
    }

    next();
  };
};
