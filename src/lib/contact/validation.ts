import { CONTACT_FIELD_LIMITS } from "./field-limits";

export interface ContactPayload {
  readonly name: string;
  readonly contact: string;
  readonly message: string;
  readonly company: string;
}

export interface ContactFieldErrors {
  readonly name?: string;
  readonly contact?: string;
  readonly message?: string;
}

export interface ContactValidationMessages {
  readonly name: string;
  readonly nameTooShort: string;
  readonly nameTooLong: string;
  readonly contact: string;
  readonly contactTooShort: string;
  readonly contactTooLong: string;
  readonly message: string;
  readonly messageTooShort: string;
  readonly messageTooLong: string;
}

export type ContactValidationResult =
  | {
      readonly ok: true;
      readonly data: ContactPayload;
      readonly isSpam: boolean;
    }
  | {
      readonly ok: false;
      readonly fieldErrors: ContactFieldErrors;
    };

const CONTACT_FIELDS = ["name", "contact", "message"] as const;

export const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === "object" && value !== null && !Array.isArray(value);
};

const getTrimmedString = (
  payload: Record<string, unknown>,
  key: keyof ContactPayload
): string => {
  const value = payload[key];

  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
};

const validateField = (
  field: (typeof CONTACT_FIELDS)[number],
  value: string,
  messages: ContactValidationMessages
): string | undefined => {
  if (!value) {
    return messages[field];
  }

  if (value.length < CONTACT_FIELD_LIMITS[`${field}MinLength`]) {
    return messages[`${field}TooShort`];
  }

  if (value.length > CONTACT_FIELD_LIMITS[`${field}MaxLength`]) {
    return messages[`${field}TooLong`];
  }

  return undefined;
};

export const validateContactPayload = (
  payload: unknown,
  messages: ContactValidationMessages
): ContactValidationResult => {
  const record = isRecord(payload) ? payload : {};
  const data: ContactPayload = {
    name: getTrimmedString(record, "name"),
    contact: getTrimmedString(record, "contact"),
    message: getTrimmedString(record, "message"),
    company: getTrimmedString(record, "company"),
  };

  const fieldErrors: ContactFieldErrors = Object.fromEntries(
    CONTACT_FIELDS.flatMap((field) => {
      const error = validateField(field, data[field], messages);
      return error ? [[field, error] as const] : [];
    })
  );

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
    };
  }

  return {
    ok: true,
    data,
    isSpam: data.company.length > 0,
  };
};
