import "server-only";

import { z } from "zod";

const backendUrlSchema = z
  .string()
  .url()
  .refine((raw) => {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  }, "ZAPSTERS_API_URL must use http or https protocol.");

const configuredBackendUrl = process.env.ZAPSTERS_API_URL?.trim();

export const BACKEND_API_URL = configuredBackendUrl
  ? backendUrlSchema.parse(configuredBackendUrl)
  : null;
