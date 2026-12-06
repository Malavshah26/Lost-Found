import { z } from "zod";
import { todayIn } from "./format";

// Form rules from SPEC §3.1. Messages say how to fix the problem.

const optionalText = (max: number, msg: string) =>
  z
    .string()
    .trim()
    .max(max, msg)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const itemInput = z
  .object({
    kind: z.enum(["lost", "found"], "Choose “I lost it” or “I found it”."),
    title: z
      .string("Add a short title, like “Black Wildcraft backpack”.")
      .trim()
      .min(1, "Add a short title, like “Black Wildcraft backpack”.")
      .max(80, "Keep the title under 80 characters."),
    category: z.string("Choose a category.").trim().min(1, "Choose a category."),
    event_date: z
      .string("Add the date.")
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Add the date."),
    location: z.string("Choose where it was lost or found.").trim().min(1, "Choose where it was lost or found."),
    spot: optionalText(80, "Keep the spot under 80 characters."),
    description: optionalText(500, "Keep the description under 500 characters."),
    photo_path: optionalText(200, "That photo couldn't be attached. Try again."),
    kept_at: optionalText(60, "Choose where the item is kept now."),
    verify_question: optionalText(120, "Keep the verification question under 120 characters."),
    reward: optionalText(60, "Keep the reward under 60 characters."),
    contact: z
      .string("Add a phone number or hostel room so people can reach you.")
      .trim()
      .min(1, "Add a phone number or hostel room so people can reach you.")
      .max(80, "Keep the contact under 80 characters."),
  })
  .superRefine((v, ctx) => {
    if (v.event_date > todayIn()) {
      ctx.addIssue({ code: "custom", path: ["event_date"], message: "The date can't be in the future." });
    }
    if (v.kind === "found" && !v.kept_at) {
      ctx.addIssue({ code: "custom", path: ["kept_at"], message: "Say where the item is kept now." });
    }
  })
  .transform((v) => ({
    ...v,
    kept_at: v.kind === "found" ? v.kept_at : null,
    verify_question: v.kind === "found" ? v.verify_question : null,
    reward: v.kind === "lost" ? v.reward : null,
  }));

export type ItemInput = z.output<typeof itemInput>;

export const replyInput = z.object({
  note: z.string("Add a short note.").trim().min(1, "Add a short note.").max(400, "Keep the note under 400 characters."),
  contact: z
    .string("Add how they can reach you.")
    .trim()
    .min(1, "Add how they can reach you.")
    .max(80, "Keep the contact under 80 characters."),
});

export const settingsInput = z.object({
  name: z.string().trim().min(1, "Add your name.").max(80, "Keep your name under 80 characters."),
  phone: optionalText(40, "Keep the phone number under 40 characters."),
  hostel_room: optionalText(40, "Keep the hostel room under 40 characters."),
});

/** The first problem as { field, message }, in form order. */
export function firstIssue(err: z.ZodError): { field: string | null; message: string } {
  const order = ["kind", "title", "category", "event_date", "location", "spot", "description", "photo_path", "kept_at", "verify_question", "reward", "contact", "note", "name", "phone", "hostel_room"];
  const issues = [...err.issues].sort(
    (a, b) => order.indexOf(String(a.path[0])) - order.indexOf(String(b.path[0])),
  );
  const i = issues[0];
  return { field: i ? String(i.path[0] ?? "") || null : null, message: i?.message ?? "Check the form and try again." };
}
