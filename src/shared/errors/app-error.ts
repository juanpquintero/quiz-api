import type { ErrorCode, ErrorDetail } from '../types/common.types';

/**
 * Contrato base de errores de dominio.
 * Implementa los constructores y subclases concretas sin exponer detalles internos en producción.
 */
export interface IAppError {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly message: string;
  readonly details?: ErrorDetail[];
  readonly isOperational: boolean;
}

export abstract class AppError extends Error implements IAppError {
  public abstract readonly statusCode: number;
  public abstract readonly code: ErrorCode;
  public abstract readonly details?: ErrorDetail[];
  public readonly isOperational = true;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  public readonly statusCode = 400;
  public readonly code = 'VALIDATION_ERROR' as const;
  public readonly details?: ErrorDetail[];

  constructor(message: string, details?: ErrorDetail[]) {
    super(message);
    this.details = details;
  }
}

export class BadRequestError extends AppError {
  public readonly statusCode = 400;
  public readonly code: ErrorCode;
  public readonly details?: ErrorDetail[];

  constructor(message: string, code: ErrorCode = 'BAD_REQUEST', details?: ErrorDetail[]) {
    super(message);
    this.code = code;
    this.details = details;
  }
}

export class UnauthorizedError extends AppError {
  public readonly statusCode = 401;
  public readonly code: ErrorCode;
  public readonly details?: ErrorDetail[];

  constructor(message = 'No autorizado', code: ErrorCode = 'UNAUTHORIZED') {
    super(message);
    this.code = code;
  }
}

export class ForbiddenError extends AppError {
  public readonly statusCode = 403;
  public readonly code: ErrorCode;
  public readonly details?: ErrorDetail[];

  constructor(message = 'Acceso denegado', code: ErrorCode = 'FORBIDDEN_ROLE') {
    super(message);
    this.code = code;
  }
}

export class NotFoundError extends AppError {
  public readonly statusCode = 404;
  public readonly code = 'NOT_FOUND' as const;
  public readonly details?: ErrorDetail[];

  constructor(message = 'Recurso no encontrado') {
    super(message);
  }
}

export class ConflictError extends AppError {
  public readonly statusCode = 409;
  public readonly code: ErrorCode;
  public readonly details?: ErrorDetail[];

  constructor(message: string, code: ErrorCode = 'EMAIL_ALREADY_EXISTS') {
    super(message);
    this.code = code;
  }
}

export class RateLimitError extends AppError {
  public readonly statusCode = 429;
  public readonly code = 'RATE_LIMIT_EXCEEDED' as const;
  public readonly details?: ErrorDetail[];

  constructor(message = 'Demasiadas solicitudes. Intente nuevamente más tarde.') {
    super(message);
  }
}

export class ServiceUnavailableError extends AppError {
  public readonly statusCode = 503;
  public readonly code = 'SERVICE_UNAVAILABLE' as const;
  public readonly details?: ErrorDetail[];

  constructor(message = 'Servicio temporalmente no disponible') {
    super(message);
  }
}
