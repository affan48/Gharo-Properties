import { z } from "zod";

export const INQUIRY_TYPES = [
  { value: "land-purchase", label: "Land purchase" },
  { value: "property-sale", label: "Property sale" },
  { value: "industrial-land", label: "Industrial land" },
  { value: "rental-inquiry", label: "Rental inquiry" },
  { value: "site-visit", label: "Site visit" },
  { value: "general-consultation", label: "General consultation" },
] as const;

export type InquiryType = (typeof INQUIRY_TYPES)[number]["value"];

export const enquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(120, "Name is too long."),
  email: z.string().trim().email("Please enter a valid email address.").max(200),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a contact number.")
    .max(25, "Phone number is too long.")
    .regex(/^[+()\d\s-]+$/, "Use digits, spaces, +, ( ) or - only."),
  type: z.enum(INQUIRY_TYPES.map((t) => t.value) as [InquiryType, ...InquiryType[]], { message: "Please choose an inquiry type." }),
  property: z.string().trim().max(120).optional().default(""),
  message: z.string().trim().min(10, "Please add a few words about your enquiry.").max(3000, "Message is too long."),
  consent: z.literal(true, { message: "Please confirm we may contact you about this enquiry." }),
  /** honeypot — must stay empty */
  company: z.string().max(0).optional().default(""),
});

export type EnquiryInput = z.input<typeof enquirySchema>;
export type Enquiry = z.output<typeof enquirySchema>;
