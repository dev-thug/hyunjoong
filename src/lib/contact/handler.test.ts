import assert from "node:assert/strict";
import test from "node:test";
import { getContactApiMessages } from "./api-messages";
import { createContactHandler } from "./handler";
import { CONTACT_RATE_LIMIT, createContactRateLimiter } from "./rate-limit";
import type { ContactPayload } from "./validation";

const ko = getContactApiMessages("ko");
const en = getContactApiMessages("en");

const VALID_INQUIRY = {
  name: "  Jane Doe ",
  contact: "jane@example.com",
  message: "Hello, this message is long enough.",
  company: "",
  locale: "en",
};

const createHarness = (
  sendEmail?: (payload: ContactPayload) => Promise<void>
) => {
  const sent: ContactPayload[] = [];
  const handler = createContactHandler({
    sendEmail:
      sendEmail ??
      (async (payload) => {
        sent.push(payload);
      }),
    rateLimiter: createContactRateLimiter(),
  });

  return { handler, sent };
};

const createRequest = (
  body: string,
  headers: Record<string, string> = {}
): Request => {
  return new Request("https://hyunjoong.kim/api/contact", {
    method: "POST",
    body,
    headers: {
      origin: "https://hyunjoong.kim",
      host: "hyunjoong.kim",
      "x-forwarded-for": "203.0.113.7",
      ...headers,
    },
  });
};

test("sends a valid inquiry through the injected email sender", async () => {
  const { handler, sent } = createHarness();

  const response = await handler(createRequest(JSON.stringify(VALID_INQUIRY)));

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(sent, [
    {
      name: "Jane Doe",
      contact: "jane@example.com",
      message: "Hello, this message is long enough.",
      company: "",
    },
  ]);
});

test("accepts honeypot submissions without sending an email", async () => {
  const { handler, sent } = createHarness();

  const response = await handler(
    createRequest(JSON.stringify({ ...VALID_INQUIRY, company: "bot company" }))
  );

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
  assert.deepEqual(sent, []);
});

test("rejects cross-origin requests before reading the body", async () => {
  const { handler, sent } = createHarness();
  const request = createRequest(JSON.stringify(VALID_INQUIRY), {
    origin: "https://evil.example",
  });

  const response = await handler(request);

  assert.equal(response.status, 403);
  assert.deepEqual(await response.json(), { ok: false, message: ko.forbidden });
  assert.equal(request.bodyUsed, false);
  assert.deepEqual(sent, []);
});

test("answers malformed JSON with a localized 400 instead of a server error", async (t) => {
  const logError = t.mock.method(console, "error", () => {});
  const { handler, sent } = createHarness();

  for (const body of ["{not json", ""]) {
    const response = await handler(createRequest(body));

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      ok: false,
      message: ko.invalidInput,
    });
  }

  assert.equal(logError.mock.callCount(), 0);
  assert.deepEqual(sent, []);
});

test("localizes validation errors from the payload locale", async () => {
  const { handler, sent } = createHarness();

  const response = await handler(
    createRequest(JSON.stringify({ ...VALID_INQUIRY, name: "", message: "short" }))
  );

  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    ok: false,
    message: en.invalidInput,
    fieldErrors: {
      name: en.validation.name,
      message: en.validation.messageTooShort,
    },
  });
  assert.deepEqual(sent, []);
});

test("reports a failed send with the generic error of the payload locale only", async (t) => {
  const logError = t.mock.method(console, "error", () => {});
  const failure = new Error("resend rejected re_secret_key");
  const { handler } = createHarness(async () => {
    throw failure;
  });

  for (const [locale, messages] of [["en", en], ["ko", ko]] as const) {
    const response = await handler(
      createRequest(JSON.stringify({ ...VALID_INQUIRY, locale }))
    );

    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), {
      ok: false,
      message: messages.genericError,
    });
  }

  assert.equal(logError.mock.callCount(), 2);
  assert.deepEqual(logError.mock.calls[0].arguments, [
    "[contact-form] Failed to process inquiry",
    failure,
  ]);
});

test("does not count invalid submissions against the rate limit", async () => {
  const { handler, sent } = createHarness();

  for (let index = 0; index < CONTACT_RATE_LIMIT.maxRequests; index += 1) {
    const response = await handler(
      createRequest(JSON.stringify({ ...VALID_INQUIRY, message: "short" }))
    );
    assert.equal(response.status, 400);
  }

  const response = await handler(createRequest(JSON.stringify(VALID_INQUIRY)));

  assert.equal(response.status, 200);
  assert.equal(sent.length, 1);
});

test("rate limits valid submissions per client with a localized 429", async () => {
  const { handler, sent } = createHarness();

  for (let index = 0; index < CONTACT_RATE_LIMIT.maxRequests; index += 1) {
    const response = await handler(createRequest(JSON.stringify(VALID_INQUIRY)));
    assert.equal(response.status, 200);
  }

  const limited = await handler(createRequest(JSON.stringify(VALID_INQUIRY)));
  const otherClient = await handler(
    createRequest(JSON.stringify(VALID_INQUIRY), {
      "x-forwarded-for": "198.51.100.9",
    })
  );

  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "3600");
  assert.deepEqual(await limited.json(), { ok: false, message: en.rateLimited });
  assert.equal(otherClient.status, 200);
  assert.equal(sent.length, CONTACT_RATE_LIMIT.maxRequests + 1);
});

test("rejects oversized bodies with or without a Content-Length header", async () => {
  const { handler, sent } = createHarness();
  const oversized = JSON.stringify({
    ...VALID_INQUIRY,
    message: "x".repeat(9_000),
  });

  const undeclared = createRequest(oversized);
  assert.equal(undeclared.headers.get("content-length"), null);
  const undeclaredResponse = await handler(undeclared);

  const declared = createRequest(JSON.stringify(VALID_INQUIRY), {
    "content-length": "9000",
  });
  const declaredResponse = await handler(declared);

  for (const response of [undeclaredResponse, declaredResponse]) {
    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), {
      ok: false,
      message: ko.requestTooLarge,
    });
  }
  assert.equal(declared.bodyUsed, false);
  assert.deepEqual(sent, []);
});

test("stops reading an undeclared body as soon as it passes the limit", async () => {
  const { handler, sent } = createHarness();
  const chunk = new TextEncoder().encode("x".repeat(1_024));
  let pulledBytes = 0;
  let cancelled = false;
  const endless = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulledBytes += chunk.byteLength;
      controller.enqueue(chunk);
    },
    cancel() {
      cancelled = true;
    },
  });

  const response = await handler(
    new Request("https://hyunjoong.kim/api/contact", {
      method: "POST",
      body: endless,
      duplex: "half",
      headers: { origin: "https://hyunjoong.kim", host: "hyunjoong.kim" },
    } as RequestInit)
  );

  assert.equal(response.status, 413);
  assert.equal(cancelled, true);
  assert.ok(pulledBytes <= 16 * 1_024, `pulled ${pulledBytes} bytes`);
  assert.deepEqual(sent, []);
});

test("accepts a body of exactly the size limit and rejects one byte more", async () => {
  const { handler } = createHarness();
  const json = JSON.stringify(VALID_INQUIRY);
  const atLimit = json + " ".repeat(8_192 - json.length);

  assert.equal((await handler(createRequest(atLimit))).status, 200);
  assert.equal((await handler(createRequest(`${atLimit} `))).status, 413);
});

test("counts honeypot submissions against the rate limit", async () => {
  const { handler, sent } = createHarness();
  const honeypot = JSON.stringify({ ...VALID_INQUIRY, company: "bot company" });

  for (let index = 0; index < CONTACT_RATE_LIMIT.maxRequests; index += 1) {
    assert.equal((await handler(createRequest(honeypot))).status, 200);
  }

  assert.equal((await handler(createRequest(honeypot))).status, 429);
  assert.equal(
    (await handler(createRequest(JSON.stringify(VALID_INQUIRY)))).status,
    429
  );
  assert.deepEqual(sent, []);
});

