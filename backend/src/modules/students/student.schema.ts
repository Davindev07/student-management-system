import { z } from "zod";

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .or(z.literal("").transform(() => undefined));

/**
 * Strict allow-listed student schemas aligned with existing MERN records.
 * Unknown properties are stripped (Zod default) to prevent mass-assignment.
 */
export const createStudentSchema = z.object({
  name: z.string().trim().min(1, "Full name is required.").max(120),
  rollNo: z.string().trim().min(1, "Roll number is required.").max(40),
  className: z.string().trim().min(1, "Class or cohort is required.").max(80),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address.")
    .max(160)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  phone: optionalTrimmedString(30),
  address: optionalTrimmedString(300),
  dob: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date of birth must use YYYY-MM-DD format.")
    .optional()
    .or(z.literal("").transform(() => undefined))
});

export const updateStudentSchema = createStudentSchema.partial().refine(
  (data) => Object.values(data).some((val) => val !== undefined),
  { message: "Provide at least one field to update." }
);

export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type UpdateStudentInput = z.infer<typeof updateStudentSchema>;

export interface StudentRecord {
  _id: string;
  name: string;
  rollNo: string;
  className: string;
  email?: string;
  phone?: string;
  address?: string;
  dob?: string;
  createdAt: string | Date;
}
