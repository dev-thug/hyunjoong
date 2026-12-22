import type { ContactFieldErrors } from "@/lib/contact/validation";

export type ContactFormField = keyof ContactFieldErrors;

export type ContactFormStatus = "idle" | "submitting" | "success" | "error";

export interface ContactFormState {
  readonly status: ContactFormStatus;
  readonly message: string;
  readonly fieldErrors: ContactFieldErrors;
}

export const CONTACT_FORM_INITIAL_STATE: ContactFormState = {
  status: "idle",
  message: "",
  fieldErrors: {},
};

export const createContactFieldErrorId = (
  field: ContactFormField
): string => {
  return `contact-${field}-error`;
};

export const getContactFieldAriaDescribedBy = (
  field: ContactFormField,
  fieldErrors: ContactFieldErrors
): string | undefined => {
  if (!fieldErrors[field]) {
    return undefined;
  }

  return createContactFieldErrorId(field);
};
