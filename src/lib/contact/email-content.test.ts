import assert from "node:assert/strict";
import test from "node:test";
import {
  buildContactEmailContent,
  deliverContactEmail,
  type ContactEmailTransport,
} from "./email-content";

test("builds text and html email content from contact payload", () => {
  const result = buildContactEmailContent(
    {
      name: "Hyunjoong Kim",
      contact: "hello@example.com",
      message: "Let's build something useful.",
      company: "",
    },
    new Date("2026-04-28T13:00:00.000Z")
  );

  assert.equal(result.subject, "New contact inquiry from Hyunjoong Kim");
  assert.match(result.text, /Name: Hyunjoong Kim/);
  assert.match(result.text, /Contact: hello@example.com/);
  assert.match(result.text, /Let's build something useful\./);
  assert.match(result.html, /<h1>New contact inquiry<\/h1>/);
});

test("escapes html special characters in email content", () => {
  const result = buildContactEmailContent(
    {
      name: "<script>alert('x')</script>",
      contact: "hello&sales@example.com",
      message: "Can we discuss <b>work</b>?",
      company: "",
    },
    new Date("2026-04-28T13:00:00.000Z")
  );

  assert.equal(
    result.subject,
    "New contact inquiry from <script>alert('x')</script>"
  );
  assert.doesNotMatch(result.html, /<script>/);
  assert.match(result.html, /&lt;script&gt;alert\(&#39;x&#39;\)&lt;\/script&gt;/);
  assert.match(result.html, /hello&amp;sales@example.com/);
  assert.match(result.html, /Can we discuss &lt;b&gt;work&lt;\/b&gt;\?/);
});

test("keeps the subject on one line whatever the name contains", () => {
  const result = buildContactEmailContent({
    name: "Bob\r\nBcc: attacker@example.com\u0000",
    contact: "bob@example.com",
    message: "Hello, this message is long enough.",
    company: "",
  });

  assert.equal(
    result.subject,
    "New contact inquiry from Bob Bcc: attacker@example.com"
  );
});

const INQUIRY = {
  name: "Jane Doe",
  contact: "jane@example.com",
  message: "Hello, this message is long enough.",
  company: "",
};
const ADDRESSES = { fromEmail: "site@example.com", toEmail: "inbox@example.com" };

test("hands the built message to the mail provider", async () => {
  const messages: Parameters<ContactEmailTransport>[0][] = [];

  await deliverContactEmail(INQUIRY, ADDRESSES, async (message) => {
    messages.push(message);
    return { error: null };
  });

  assert.equal(messages.length, 1);
  assert.equal(messages[0].from, "site@example.com");
  assert.deepEqual(messages[0].to, ["inbox@example.com"]);
  assert.equal(messages[0].subject, "New contact inquiry from Jane Doe");
  assert.match(messages[0].text, /Contact: jane@example\.com/);
});

test("turns a provider error result into a thrown error that keeps the cause", async () => {
  const providerError = { name: "validation_error", message: "Invalid from" };

  await assert.rejects(
    deliverContactEmail(INQUIRY, ADDRESSES, async () => ({ error: providerError })),
    (error: Error) => {
      assert.equal(error.message, "Failed to send contact email");
      assert.equal(error.cause, providerError);
      return true;
    }
  );
});

