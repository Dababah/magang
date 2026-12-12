import { z } from "zod";
import { namaLengkapSchema, nippSchema } from "@/lib/validators/statement";

const employeeFields = {
  namaLengkap: namaLengkapSchema,
  nipp: nippSchema,
  jabatan: z.string().trim().min(2).max(150),
  tempatKedudukan: z.string().trim().min(2).max(150),
  businessAreaId: z.number().int().positive(),
  atasanId: z.number().int().positive().nullable(),
};

const accountFields = {
  role: z.enum(["PEKERJA", "ATASAN", "ADMIN_TI", "SUPER_ADMIN"]),
  email: z.string().trim().email().max(190).nullable(),
};

export const createEmployeeSchema = z.object({
  ...employeeFields,
  account: z.object({
    ...accountFields,
    password: z.string().min(12).max(128),
  }),
});

export const updateEmployeeSchema = z.object({
  ...employeeFields,
  account: z.object({
    ...accountFields,
    password: z.string().min(12).max(128).optional(),
  }),
});

export const setEmployeeActiveSchema = z.object({
  action: z.literal("set-active"),
  active: z.boolean(),
});
