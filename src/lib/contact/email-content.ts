import type { ContactEmailConfig } from "./config";
import type { ContactPayload } from "./validation";

export interface ContactEmailContent {
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

const escapeHtml = (value: string): string => {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

export const buildContactEmailContent = (
  payload: ContactPayload,
  submittedAt: Date = new Date()
): ContactEmailContent => {
  const submittedAtIso = submittedAt.toISOString();

  return {
    // A mail subject is a single header line: collapse control characters
    // so a name can never continue into another header.
    subject: `New contact inquiry from ${payload.name.replace(/[\u0000-\u001f\u007f]+/g, " ").trim()}`,
    text: [
      "New contact inquiry",
      "",
      `Name: ${payload.name}`,
      `Contact: ${payload.contact}`,
      `Submitted at: ${submittedAtIso}`,
      "",
      "Message:",
      payload.message,
    ].join("\n"),
    html: [
      "<h1>New contact inquiry</h1>",
      "<dl>",
      `<dt>Name</dt><dd>${escapeHtml(payload.name)}</dd>`,
      `<dt>Contact</dt><dd>${escapeHtml(payload.contact)}</dd>`,
      `<dt>Submitted at</dt><dd>${escapeHtml(submittedAtIso)}</dd>`,
      "</dl>",
      "<h2>Message</h2>",
      `<p>${escapeHtml(payload.message).replace(/\n/g, "<br />")}</p>`,
    ].join(""),
  };
};

/** The one call this module makes on the mail provider, so tests can stand in for it. */
export type ContactEmailTransport = (message: {
  readonly from: string;
  readonly to: string[];
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}) => Promise<{ readonly error: unknown }>;

export const deliverContactEmail = async (
  payload: ContactPayload,
  { fromEmail, toEmail }: Pick<ContactEmailConfig, "fromEmail" | "toEmail">,
  send: ContactEmailTransport
): Promise<void> => {
  const { error } = await send({
    from: fromEmail,
    to: [toEmail],
    ...buildContactEmailContent(payload),
  });

  // The provider reports failures in the result instead of throwing.
  if (error) {
    throw new Error("Failed to send contact email", { cause: error });
  }
};
