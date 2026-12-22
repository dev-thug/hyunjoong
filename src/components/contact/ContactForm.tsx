"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Locale } from "@/i18n-config";
import { CONTACT_FIELD_LIMITS } from "@/lib/contact/field-limits";
import type {
  ContactFieldErrors,
  ContactPayload,
} from "@/lib/contact/validation";
import {
  CONTACT_FORM_INITIAL_STATE,
  createContactFieldErrorId,
  getContactFieldAriaDescribedBy,
  type ContactFormField,
  type ContactFormState,
} from "./contact-form-state";

interface ContactDictionary {
  readonly fields: {
    readonly name: string;
    readonly name_placeholder: string;
    readonly contact: string;
    readonly contact_placeholder: string;
    readonly message: string;
    readonly message_placeholder: string;
  };
  readonly validation: {
    readonly name_required: string;
    readonly contact_required: string;
    readonly message_required: string;
  };
  readonly submit: string;
  readonly submitting: string;
  readonly success: string;
  readonly error: string;
  readonly timeout_error: string;
}

interface ContactFormProps {
  readonly dict: ContactDictionary;
  readonly lang: Locale;
}

interface ContactApiResponse {
  readonly ok: boolean;
  readonly message?: string;
  readonly fieldErrors?: ContactFieldErrors;
}

const CONTROL_CLASS_NAME =
  "rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white outline-none transition-colors placeholder:text-gray-600 focus-visible:border-white/30 focus-visible:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-white/30 focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950";

// Fields with `inputProps` render an <input>; the others render a <textarea>.
const CONTACT_FIELDS: readonly {
  readonly name: ContactFormField;
  readonly inputProps?: { readonly type: "text"; readonly autoComplete: string };
}[] = [
  { name: "name", inputProps: { type: "text", autoComplete: "name" } },
  { name: "contact", inputProps: { type: "text", autoComplete: "on" } },
  { name: "message" },
];

const getTrimmedFormValue = (
  formData: FormData,
  key: keyof ContactPayload
): string => {
  const value = formData.get(key);

  if (typeof value !== "string") {
    return "";
  }

  return value.trim();
};

const getContactFormValues = (form: HTMLFormElement): ContactPayload => {
  const formData = new FormData(form);

  return {
    name: getTrimmedFormValue(formData, "name"),
    contact: getTrimmedFormValue(formData, "contact"),
    message: getTrimmedFormValue(formData, "message"),
    company: getTrimmedFormValue(formData, "company"),
  };
};

const getRequiredFieldErrors = (
  values: ContactPayload,
  dict: ContactDictionary
): ContactFieldErrors => {
  return Object.fromEntries(
    CONTACT_FIELDS.filter(({ name }) => !values[name]).map(
      ({ name }) => [name, dict.validation[`${name}_required`]] as const
    )
  );
};

const ContactForm = ({ dict, lang }: ContactFormProps) => {
  const [formState, setFormState] = useState<ContactFormState>(
    CONTACT_FORM_INITIAL_STATE
  );
  const isSubmitting = formState.status === "submitting";
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const form = event.currentTarget;
    const values = getContactFormValues(form);
    const fieldErrors = getRequiredFieldErrors(values, dict);

    if (Object.keys(fieldErrors).length > 0) {
      setFormState({
        status: "error",
        message: dict.error,
        fieldErrors,
      });
      const firstInvalidField = Object.keys(fieldErrors)[0];
      const control = form.elements.namedItem(firstInvalidField);
      if (control instanceof HTMLElement) control.focus();
      return;
    }

    setFormState({
      status: "submitting",
      message: "",
      fieldErrors: {},
    });

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 15000);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...values, locale: lang }),
        signal: controller.signal,
      });
      const result = (await response.json()) as ContactApiResponse;

      if (!response.ok || !result.ok) {
        setFormState({
          status: "error",
          message: result.message ?? dict.error,
          fieldErrors: result.fieldErrors ?? {},
        });
        return;
      }

      form.reset();
      setFormState({
        status: "success",
        message: dict.success,
        fieldErrors: {},
      });
    } catch (error) {
      const isTimeoutError =
        error instanceof DOMException && error.name === "AbortError";

      setFormState({
        status: "error",
        message: isTimeoutError ? dict.timeout_error : dict.error,
        fieldErrors: {},
      });
    } finally {
      window.clearTimeout(timeoutId);
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="glass-panel bg-noise rounded-3xl border p-4 shadow-2xl shadow-black/20 sm:p-6 lg:p-8"
      noValidate
    >
      <div className="space-y-5">
        {CONTACT_FIELDS.map(({ name, inputProps }) => {
          const error = formState.fieldErrors[name];
          const controlProps = {
            id: name,
            name,
            ...inputProps,
            minLength: CONTACT_FIELD_LIMITS[`${name}MinLength`],
            maxLength: CONTACT_FIELD_LIMITS[`${name}MaxLength`],
            placeholder: dict.fields[`${name}_placeholder`],
            className: `${
              inputProps ? "min-h-12 w-full" : "min-h-40 w-full resize-y"
            } ${CONTROL_CLASS_NAME}`,
            "aria-invalid": error ? ("true" as const) : undefined,
            "aria-describedby": getContactFieldAriaDescribedBy(
              name,
              formState.fieldErrors
            ),
            disabled: isSubmitting,
            required: true,
          };

          return (
            <div key={name}>
              <label
                htmlFor={name}
                className="mb-2 block text-xs font-mono uppercase tracking-[0.18em] text-gray-400"
              >
                {dict.fields[name]}
              </label>
              {inputProps ? (
                <input {...controlProps} />
              ) : (
                <textarea {...controlProps} />
              )}
              <p
                role={error ? "alert" : undefined}
                id={createContactFieldErrorId(name)}
                className={error ? "mt-2 text-xs text-red-300" : "sr-only"}
              >
                {error}
              </p>
            </div>
          );
        })}

        <div className="hidden">
          <label htmlFor="company" aria-hidden="true">
            Company
          </label>
          <input
            id="company"
            name="company"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p
          className={`text-sm ${
            formState.status === "success" ? "text-green-300" : "text-gray-400"
          }`}
          aria-live="polite"
        >
          {formState.message}
        </p>
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-12 rounded-full bg-white px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.18em] text-black transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:bg-gray-500 disabled:text-gray-900"
        >
          {isSubmitting ? dict.submitting : dict.submit}
        </button>
      </div>
    </form>
  );
};

export default ContactForm;
