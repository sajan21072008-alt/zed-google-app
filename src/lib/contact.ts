import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Please add your name").max(100, "Keep your name under 100 characters"),
  email: z.string().trim().email("Enter a valid email address").max(255),
  message: z.string().trim().min(1, "Please write a message").max(2000, "Keep your message under 2000 characters"),
  // Hidden field a person leaves empty.
  trap: z.string().max(200).default(""),
});

export type ContactInput = z.input<typeof contactSchema>;
