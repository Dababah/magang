import { z } from "zod";

export const loginSchema = z.object({
  nipp: z
    .string()
    .trim()
    .regex(/^\d{5,12}$/, "NIPP harus berupa 5-12 digit angka"),
  password: z.string().min(1, "Kata sandi wajib diisi").max(128),
});
