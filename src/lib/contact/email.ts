import "server-only";

import { Resend } from "resend";
import { getContactEmailConfig } from "./config";
import { deliverContactEmail } from "./email-content";
import type { ContactPayload } from "./validation";

export const sendContactEmail = async (
  payload: ContactPayload
): Promise<void> => {
  const config = getContactEmailConfig();
  const resend = new Resend(config.resendApiKey);

  await deliverContactEmail(payload, config, (message) =>
    resend.emails.send(message)
  );
};
