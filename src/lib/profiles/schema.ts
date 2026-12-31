import { z } from "zod";
import { MAX_AMOUNT } from "@/lib/money/amount";
import { PROFILE_ID } from "./id";

const text = (max = 120) => z.string().trim().max(max);
export const required = (label: string, max = 120) => text(max).min(1, `${label} is required`);

export const postalSchema = z.string().trim().regex(/^\d{2}-\d{3}$/, "Use the format 00-000");
export const nipSchema = text(20).refine((v) => /^\d{10}$/.test(v.replace(/[\s-]/g, "")), "NIP must have 10 digits");
const emailOrEmpty = z.union([z.literal(""), z.email("Enter a valid email address")]);

const amountSchema = z.number("Enter an amount").positive("Must be above 0").max(MAX_AMOUNT);

/** What the profile form edits. */
export const profileFieldsSchema = z.object({
  firstName: required("First name", 60),
  lastName: required("Last name", 60),
  fullName: required("Full name"),
  street: required("Street"),
  postalCode: postalSchema,
  city: required("City", 60),
  nip: nipSchema,
  monthlyAmount: amountSchema,
  adlookMonthlyAmount: amountSchema,
  monthlyHours: z.number("Enter the hours").positive("Must be above 0").max(744),
  recipientEmail: emailOrEmpty,
  emailSubject: required("Email subject", 300),
  emailBody: text(5000),
});

export const profileSchema = profileFieldsSchema.extend({
  id: z.string().regex(PROFILE_ID),
  // Profiles saved before there were two companies don't have these.
  adlookMonthlyAmount: amountSchema.catch(1000),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type ProfileFields = z.infer<typeof profileFieldsSchema>;
export type Profile = z.infer<typeof profileSchema>;
