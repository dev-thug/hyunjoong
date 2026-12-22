import { getContactApiMessages, getContactPayloadLocale } from "./api-messages";
import { isAllowedContactOrigin } from "./origin";
import {
  getContactRequestIdentifier,
  type ContactRateLimiter,
} from "./rate-limit";
import {
  validateContactPayload,
  type ContactFieldErrors,
  type ContactPayload,
} from "./validation";

const MAX_CONTACT_REQUEST_BYTES = 8_192;

interface ContactApiSuccessResponse {
  readonly ok: true;
}

interface ContactApiErrorResponse {
  readonly ok: false;
  readonly message: string;
  readonly fieldErrors?: ContactFieldErrors;
}

type ContactApiResponse = ContactApiSuccessResponse | ContactApiErrorResponse;

interface ContactHandlerDependencies {
  readonly sendEmail: (payload: ContactPayload) => Promise<void>;
  readonly rateLimiter: ContactRateLimiter;
}

const jsonResponse = (
  body: ContactApiResponse,
  init?: ResponseInit
): Response => {
  return Response.json(body, init);
};

const isRequestTooLarge = (request: Request): boolean => {
  const contentLength = request.headers.get("content-length");

  if (!contentLength) {
    return false;
  }

  const parsedContentLength = Number(contentLength);
  return (
    Number.isFinite(parsedContentLength) &&
    parsedContentLength > MAX_CONTACT_REQUEST_BYTES
  );
};

export const createContactHandler = ({
  sendEmail,
  rateLimiter,
}: ContactHandlerDependencies) => {
  return async (request: Request): Promise<Response> => {
    // The locale travels in the body, so responses sent before it is parsed
    // use the default locale.
    let messages = getContactApiMessages("ko");

    if (
      !isAllowedContactOrigin(
        request.headers.get("origin"),
        request.headers.get("host")
      )
    ) {
      return jsonResponse(
        { ok: false, message: messages.forbidden },
        { status: 403 }
      );
    }

    try {
      const body = isRequestTooLarge(request)
        ? null
        : await request.arrayBuffer();

      if (!body || body.byteLength > MAX_CONTACT_REQUEST_BYTES) {
        return jsonResponse(
          { ok: false, message: messages.requestTooLarge },
          { status: 413 }
        );
      }

      let payload: unknown;
      try {
        payload = JSON.parse(new TextDecoder().decode(body));
      } catch {
        return jsonResponse(
          { ok: false, message: messages.invalidInput },
          { status: 400 }
        );
      }

      messages = getContactApiMessages(getContactPayloadLocale(payload));
      const validationResult = validateContactPayload(
        payload,
        messages.validation
      );

      if (!validationResult.ok) {
        return jsonResponse(
          {
            ok: false,
            message: messages.invalidInput,
            fieldErrors: validationResult.fieldErrors,
          },
          { status: 400 }
        );
      }

      if (!rateLimiter.isAllowed(getContactRequestIdentifier(request.headers))) {
        return jsonResponse(
          { ok: false, message: messages.rateLimited },
          { status: 429, headers: { "Retry-After": "3600" } }
        );
      }

      if (validationResult.isSpam) {
        return jsonResponse({ ok: true });
      }

      await sendEmail(validationResult.data);

      return jsonResponse({ ok: true });
    } catch (error) {
      console.error("[contact-form] Failed to process inquiry", error);

      return jsonResponse(
        { ok: false, message: messages.genericError },
        { status: 500 }
      );
    }
  };
};
