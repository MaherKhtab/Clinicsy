import { z } from "zod";

export const localeSchema = z.enum(["ar", "de", "en"]);
export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z
  .string()
  .min(10, "password_too_short")
  .max(200)
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "password_too_weak");

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: emailSchema,
  password: passwordSchema,
  locale: localeSchema.default("en"),
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});

export const resetRequestSchema = z.object({ email: emailSchema });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });
