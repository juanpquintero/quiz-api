import { z } from 'zod';
import { emailSchema, nameSchema, passwordSchema } from '../../shared/utils/validation';

export const createUserBodySchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(['TEACHER', 'STUDENT']),
});

export const listUsersQuerySchema = z.object({
  role: z.enum(['TEACHER', 'STUDENT']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
