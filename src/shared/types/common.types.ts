/**
 * Tipos y contratos compartidos transversales a toda la API.
 * Sin dependencias de Express ni de Prisma.
 */

export type Role = 'ADMIN' | 'TEACHER' | 'STUDENT';

export type ManageableUserRole = Exclude<Role, 'ADMIN'>; // 'TEACHER' | 'STUDENT'

export interface JwtPayload {
  sub: string;
  role: Role;
  institutionId: string;
  iat?: number;
  exp?: number;
}

export interface AuthenticatedUser {
  userId: string;
  role: Role;
  institutionId: string;
}

export interface PaginationQuery {
  page: number;
  limit: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'INVALID_CREDENTIALS'
  | 'FORBIDDEN_ROLE'
  | 'ACCOUNT_OR_INSTITUTION_INACTIVE'
  | 'NOT_FOUND'
  | 'EMAIL_ALREADY_EXISTS'
  | 'INSTITUTION_ALREADY_EXISTS'
  | 'EMAIL_OR_INSTITUTION_EXISTS'
  | 'RATE_LIMIT_EXCEEDED'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE';

export interface ErrorDetail {
  field: string;
  issue: string;
}

export interface ApiSuccessResponse<T, M = undefined> {
  success: true;
  data: T;
  meta?: M;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    details?: ErrorDetail[];
    traceId: string;
  };
}
