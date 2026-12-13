import { z } from 'zod';

export const nameSchema = z
  .string()
  .trim()
  .min(2, 'El nombre debe tener al menos 2 caracteres')
  .max(150, 'El nombre no puede superar los 150 caracteres');

export const emailSchema = z
  .string()
  .trim()
  .email('El formato del correo electrónico no es válido')
  .max(255, 'El correo electrónico no puede superar los 255 caracteres')
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(128, 'La contraseña no puede superar los 128 caracteres')
  .regex(/[A-Z]/, 'La contraseña debe contener al menos una letra mayúscula')
  .regex(/[a-z]/, 'La contraseña debe contener al menos una letra minúscula')
  .regex(/[0-9]/, 'La contraseña debe contener al menos un número');
