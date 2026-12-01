"use server";

import {
  sampleRequestSchema,
  type SampleRequestField,
  type SampleRequestState,
} from "@/lib/sampleRequest";
import { coffees } from "@/src/content/coffees";

export async function submitSampleRequest(
  _prev: SampleRequestState,
  formData: FormData,
): Promise<SampleRequestState> {
  const text = (key: string) => {
    const v = formData.get(key);
    return typeof v === "string" ? v : "";
  };
  const input = {
    name: text("name"),
    company: text("company"),
    email: text("email"),
    country: text("country"),
    coffees: formData
      .getAll("coffees")
      .filter((v): v is string => typeof v === "string" && coffees.some((c) => c.slug === v)),
    volume: text("volume"),
    message: text("message"),
  };
  const parsed = sampleRequestSchema.safeParse({ ...input, message: input.message || undefined });

  if (!parsed.success) {
    const errors: SampleRequestState["errors"] = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as SampleRequestField;
      errors[field] ??= field;
    }
    return { status: "error", errors, values: input };
  }

  // Nothing is stored or sent until Phase 3 adds the SampleRequest model, so the
  // form says so instead of pretending. The payload is not logged: it holds
  // personal data (threat T-05).
  return { status: "unavailable", values: input };
}
