import { z } from "zod";
import { isIsoDate } from "@/lib/dates/period";
import { MAX_AMOUNT } from "@/lib/money/amount";

const text = (max = 120) => z.string().trim().max(max);
const required = (label: string, max = 120) => text(max).min(1, `${label} is required`);

export const nipSchema = text(20).refine((v) => /^\d{10}$/.test(v.replace(/[\s-]/g, "")), "NIP must have 10 digits");
const emailOrEmpty = z.union([z.literal(""), z.email("Enter a valid email address")]);

/** What the profile form edits. */
export const profileFieldsSchema = z.object({
  profileName: required("Profile name", 60),
  firstName: required("First name", 60),
  lastName: required("Last name", 60),
  fullName: required("Full name"),
  street: required("Street"),
  postalCode: z.string().trim().regex(/^\d{2}-\d{3}$/, "Use the format 00-000"),
  city: required("City", 60),
  nip: nipSchema,
  clientName: required("Company name"),
  clientStreet: required("Company street"),
  clientPostalCode: z.string().trim().regex(/^\d{2}-\d{3}$/, "Use the format 00-000"),
  clientCity: required("Company city", 60),
  clientNip: nipSchema,
  contractDate: z.string().refine(isIsoDate, "Contract date is required"),
  monthlyAmount: z.number("Enter an amount").positive("Must be above 0").max(MAX_AMOUNT),
  monthlyHours: z.number("Enter the hours").positive("Must be above 0").max(744),
  recipientEmail: emailOrEmpty,
  emailSubject: required("Email subject", 300),
  emailBody: text(5000),
});

export const profileSchema = profileFieldsSchema.extend({
  id: z.string().min(1).max(100),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ProfileFields = z.infer<typeof profileFieldsSchema>;
export type Profile = z.infer<typeof profileSchema>;
