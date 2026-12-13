import { z } from 'zod';
import { emailSchema, nameSchema, passwordSchema } from '../../shared/utils/validation';

export const registerBodySchema = z
  .object({
    institutionName: z
      .string()
      .trim()
      .min(2, 'El nombre de la institución debe tener al menos 2 caracteres')
      .max(150, 'El nombre de la institución no puede superar los 150 caracteres'),
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'La contraseña es requerida'),
});
