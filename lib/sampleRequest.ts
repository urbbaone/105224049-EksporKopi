// Zod schema for the public sample-request form.
// Error messages are dictionary keys so the client can show them in either language.

import { z } from "zod";

export const volumeValues = ["lt1", "1to10", "10to50", "gt50"] as const;

export const sampleRequestSchema = z.object({
  name: z.string().trim().min(2, "name").max(80, "name"),
  company: z.string().trim().min(2, "company").max(120, "company"),
  email: z.email("email").max(160, "email"),
  country: z.string().trim().min(2, "country").max(80, "country"),
  coffees: z.array(z.string()).min(1, "coffees").max(10, "coffees"),
  volume: z.enum(volumeValues, "volume"),
  message: z.string().max(1000, "message").optional(),
});

export type SampleRequest = z.infer<typeof sampleRequestSchema>;
export type SampleRequestField = keyof SampleRequest;

export interface SampleRequestState {
  status: "idle" | "unavailable" | "error";
  errors?: Partial<Record<SampleRequestField, SampleRequestField>>;
  /** Echoed back on error so the form can refill what the buyer typed. */
  values?: { [K in SampleRequestField]?: K extends "coffees" ? string[] : string };
}
