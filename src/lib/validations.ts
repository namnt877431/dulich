import { z } from "zod";

const sanitize = (val: string) =>
  val.replace(/<[^>]*>/g, "").replace(/[<>"'&]/g, "");

export const loginSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
});

export const registerSchema = z
  .object({
    email: z.string().email("Email không hợp lệ"),
    displayName: z
      .string()
      .min(2, "Tên phải có ít nhất 2 ký tự")
      .max(50)
      .transform(sanitize),
    password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["confirmPassword"],
  });

export const tripSchema = z.object({
  name: z
    .string()
    .min(1, "Tên chuyến đi là bắt buộc")
    .max(100)
    .transform(sanitize),
  description: z
    .string()
    .max(500)
    .optional()
    .transform((v) => (v ? sanitize(v) : v)),
  start_date: z.string().min(1, "Ngày bắt đầu là bắt buộc"),
  end_date: z.string().min(1, "Ngày kết thúc là bắt buộc"),
});

export const itineraryItemSchema = z.object({
  title: z
    .string()
    .min(1, "Tiêu đề là bắt buộc")
    .max(200)
    .transform(sanitize),
  description: z
    .string()
    .max(1000)
    .optional()
    .transform((v) => (v ? sanitize(v) : v)),
  location_name: z
    .string()
    .max(200)
    .optional()
    .transform((v) => (v ? sanitize(v) : v)),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  google_maps_url: z.string().url().optional().nullable().or(z.literal("").transform(() => null)),
  start_time: z.string().optional().nullable(),
  end_time: z.string().optional().nullable(),
  category: z.enum([
    "transport",
    "accommodation",
    "activity",
    "food",
    "other",
  ]),
  day_number: z.number().int().positive(),
  sort_order: z.number().int().min(0),
});

export const expenseSchema = z.object({
  title: z
    .string()
    .min(1, "Tiêu đề là bắt buộc")
    .max(200)
    .transform(sanitize),
  amount: z.number().positive("Số tiền phải lớn hơn 0"),
  currency: z.string().default("VND"),
  category: z.enum([
    "transport",
    "accommodation",
    "food",
    "activity",
    "shopping",
    "other",
  ]),
  notes: z
    .string()
    .max(500)
    .optional()
    .transform((v) => (v ? sanitize(v) : v)),
  split_among: z.array(z.string().uuid()).min(1, "Chọn ít nhất một thành viên"),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type TripInput = z.infer<typeof tripSchema>;
export type ItineraryItemInput = z.infer<typeof itineraryItemSchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
