import { z } from "zod";

export const namaLengkapSchema = z
  .string()
  .trim()
  .min(3, "Nama minimal 3 karakter")
  .max(120, "Nama maksimal 120 karakter")
  .regex(
    /^[A-Za-zÀ-ÿ'.\s-]+$/,
    "Nama hanya boleh berisi huruf, spasi, titik, apostrof, atau tanda hubung",
  );

export const nippSchema = z
  .string()
  .trim()
  .regex(/^\d{5,12}$/, "NIPP harus berupa 5-12 digit angka");

const jabatanSchema = z
  .string()
  .trim()
  .min(2, "Jabatan minimal 2 karakter")
  .max(120, "Jabatan maksimal 120 karakter");

const tempatKedudukanSchema = z
  .string()
  .trim()
  .min(2, "Tempat kedudukan minimal 2 karakter")
  .max(120, "Tempat kedudukan maksimal 120 karakter");

const tandaTanganSchema = z
  .string()
  .max(1_000_000, "Ukuran tanda tangan terlalu besar")
  .regex(
    /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/,
    "Format tanda tangan tidak valid",
  );

export const createStatementSchema = z.object({
  alasan: z
    .string()
    .trim()
    .min(10, "Alasan minimal 10 karakter")
    .max(5000, "Alasan maksimal 5.000 karakter"),
  formVersionId: z.number().int().positive(),
  tempatKedudukan: z
    .string()
    .trim()
    .min(2, "Tempat kedudukan minimal 2 karakter")
    .max(120, "Tempat kedudukan maksimal 120 karakter")
    .optional(),
  tandaTanganBase64: tandaTanganSchema,
}).strict();

export const updateStatementSchema = z.object({
  alasan: z
    .string()
    .trim()
    .min(10, "Alasan minimal 10 karakter")
    .max(5000, "Alasan maksimal 5.000 karakter"),
  namaLengkap: namaLengkapSchema,
  nipp: nippSchema,
  jabatan: jabatanSchema,
  tempatKedudukan: tempatKedudukanSchema,
  tandaTanganBase64: tandaTanganSchema,
});

export const statementStatusSchema = z.enum([
  "DRAFT",
  "DIAJUKAN",
  "DISETUJUI_ATASAN",
  "SELESAI",
  "DITOLAK",
]);
