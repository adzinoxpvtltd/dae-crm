import { z } from "zod";
import { parseLines, parseTimeline } from "./settings-core";
import { istInputToIso, normalizeMobile } from "./utils";

const text = (max: number) => z.string().trim().max(max);
const required = (label: string, max = 120) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const mobile = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = normalizeMobile(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit Indian mobile number" });
      return z.NEVER;
    }
    return n;
  });

const optionalMobile = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (!v) return "";
    const n = normalizeMobile(v);
    if (!n) {
      ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit Indian mobile number" });
      return z.NEVER;
    }
    return n;
  });

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date");

const dateTime = (label: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      const iso = istInputToIso(v);
      if (!iso || Number.isNaN(Date.parse(iso))) {
        ctx.addIssue({ code: "custom", message: `${label} is required` });
        return z.NEVER;
      }
      return iso;
    });

const amount = z.coerce
  .number({ error: "Enter a valid amount" })
  .finite()
  .positive("Amount must be greater than zero")
  .max(100_000_000, "Amount is too large")
  .transform((n) => Math.round(n * 100) / 100);

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(100)
  .regex(/[a-z]/, "Password needs a lowercase letter")
  .regex(/[A-Z]/, "Password needs an uppercase letter")
  .regex(/\d/, "Password needs a digit");

const money = (label: string) =>
  z.coerce
    .number({ error: `Enter a valid ${label}` })
    .finite()
    .min(0, `${label} cannot be negative`)
    .max(100_000_000)
    .transform((n) => Math.round(n * 100) / 100);

export const clientSchema = z
  .object({
    name: required("Client name"),
    mobile,
    whatsapp: optionalMobile,
    email: z.union([z.literal(""), z.string().trim().toLowerCase().email("Enter a valid email").max(200)]),
    business: text(150),
    service: text(150),
    billingType: z.enum(["one-time", "monthly"], { error: "Choose a billing type" }),
    totalAmount: money("total amount"),
    monthlyAmount: money("monthly amount"),
    setupAt: dateTime("Setup date & time"),
    dueDate: dateOnly,
    assignedTo: text(60),
    notes: text(1000),
    gstin: z.preprocess(
      (v) => (v == null ? "" : v),
      z
        .string()
        .trim()
        .toUpperCase()
        .refine((v) => v === "" || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(v), "Enter a valid 15-character GST number"),
    ),
    stage: z.enum(["lead", "active"]).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.billingType === "monthly" && v.monthlyAmount <= 0) {
      ctx.addIssue({ code: "custom", path: ["monthlyAmount"], message: "Enter the monthly amount" });
    }
    if (v.billingType === "one-time" && v.totalAmount <= 0) {
      ctx.addIssue({ code: "custom", path: ["totalAmount"], message: "Enter the total amount" });
    }
  })
  .transform((v) => (v.billingType === "monthly" ? { ...v, totalAmount: 0 } : { ...v, monthlyAmount: 0 }));

export const PAYMENT_METHODS = ["UPI", "Bank Transfer", "Cash", "Other"] as const;

export const paymentSchema = z
  .object({
    clientId: required("Client", 60),
    amount,
    method: z.enum(PAYMENT_METHODS, { error: "Choose a payment method" }),
    upiId: text(80),
    upiName: text(120),
    paidAt: dateTime("Payment date & time"),
    reference: text(120),
    notes: text(500),
    token: required("Form token", 80),
  })
  .superRefine((v, ctx) => {
    if (v.method === "UPI") {
      if (!v.upiName) ctx.addIssue({ code: "custom", path: ["upiName"], message: "UPI payer name is required" });
      if (v.upiId && !/^[\w.\-]+@[\w.\-]{2,}$/.test(v.upiId)) {
        ctx.addIssue({ code: "custom", path: ["upiId"], message: "Enter a valid UPI ID like name@bank" });
      }
    }
  });

export const noteSchema = z.object({
  clientId: required("Client", 60),
  text: required("Note", 1000),
  followUpOn: z.union([z.literal(""), dateOnly]),
});

export const linkSchema = z.object({
  clientId: required("Client", 60),
  text: required("Title", 120),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => /^https?:\/\/[^\s]+$/i.test(v), "Enter a full link starting with http:// or https://"),
});

export const noteEditSchema = z.object({
  text: required("Note", 1000),
  followUpOn: z.union([z.literal(""), dateOnly]),
});

export const linkEditSchema = z.object({
  text: required("Title", 120),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => /^https?:\/\/[^\s]+$/i.test(v), "Enter a full link starting with http:// or https://"),
});

export const rateChangeSchema = z.object({
  amount: z.coerce
    .number({ error: "Enter the new monthly amount" })
    .finite()
    .positive("Amount must be greater than zero")
    .max(100_000_000)
    .transform((n) => Math.round(n * 100) / 100),
  from: dateOnly,
});

export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email().max(200) });

export const resetPasswordSchema = z.object({ token: z.string().min(20).max(2000), password: passwordSchema });

export const reminderRequestSchema = z.object({
  clientId: required("Client", 60),
  message: required("Message", 1000),
});

export const userCreateSchema = z.object({
  name: required("Name", 100),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  role: z.enum(["admin", "staff"], { error: "Choose a role" }),
  password: passwordSchema,
});

export const userEditSchema = z.object({
  name: required("Name", 100),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(200),
  role: z.enum(["admin", "staff"], { error: "Choose a role" }),
  status: z.enum(["active", "inactive"]),
});

export const changePasswordSchema = z.object({
  current: z.string().min(1, "Enter your current password"),
  next: passwordSchema,
});

export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Invalid input";
}

const optionalText = (max: number) => z.preprocess((v) => (v == null ? "" : v), z.string().trim().max(max));

export const settingsSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required").max(80),
  businessPhone: optionalText(30),
  businessUpiId: z.preprocess(
    (v) => (v == null ? "" : v),
    z.string().trim().refine((v) => v === "" || /^[\w.\-]+@[\w.\-]{2,}$/.test(v), "Enter a valid UPI ID like name@bank"),
  ),
  businessGstin: z.preprocess(
    (v) => (v == null ? "" : v),
    z.string().trim().toUpperCase().refine((v) => v === "" || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(v), "Enter a valid 15-character GST number"),
  ),
  gstRate: z.preprocess(
    (v) => (v === "" || v == null ? 0 : v),
    z.coerce.number({ error: "Enter a GST percentage like 18" }).min(0, "GST cannot be negative").max(50, "GST cannot be above 50%"),
  ),
  invoicePrefix: z.string().trim().regex(/^[A-Za-z0-9-]{1,12}$/, "Use 1 to 12 letters, digits or dashes"),
  refundPolicy: z.string().trim().min(1, "Write the refund policy").max(300),
  timeline: z.string().max(4000).superRefine((v, ctx) => {
    const lines = parseLines(v);
    if (lines.length === 0) return;
    if (parseTimeline(v).length !== lines.length) {
      ctx.addIssue({ code: "custom", message: "Write each line as: Day 1 to 2 | What happens" });
    }
  }),
  afterPayment: z.string().max(4000),
  terms: z.string().max(6000),
});
