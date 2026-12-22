import { sendContactEmail } from "@/lib/contact/email";
import { createContactHandler } from "@/lib/contact/handler";
import { contactRateLimiter } from "@/lib/contact/rate-limit";

export const runtime = "nodejs";

export const POST = createContactHandler({
  sendEmail: sendContactEmail,
  rateLimiter: contactRateLimiter,
});
