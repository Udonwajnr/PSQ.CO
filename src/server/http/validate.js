import "server-only";
import { z } from "zod";
import {
  badRequest,
  payloadTooLarge,
  unsupportedMediaType,
  validationError,
} from "@/server/errors/app-error";
import { idSchema } from "./fields";

const DEFAULT_MAX_BYTES = 100 * 1024;

/** Returns parsed data or throws a 422 with per-field messages. */
export function parseInput(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw validationError(undefined, {
    details: result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })),
  });
}

/** Reads a size-capped JSON body and validates it. Not for webhooks, which need the raw body. */
export async function parseJsonBody(request, schema, { maxBytes = DEFAULT_MAX_BYTES } = {}) {
  const mediaType = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") throw unsupportedMediaType();

  const text = new TextDecoder().decode(await readBytes(request, maxBytes));
  let json;
  try {
    json = JSON.parse(text);
  } catch (cause) {
    throw badRequest("The request body is not valid JSON.", { cause });
  }
  return parseInput(schema, json);
}

export function parseSearchParams(request, schema) {
  return parseInput(schema, Object.fromEntries(new URL(request.url).searchParams));
}

const idParams = z.object({ id: idSchema });

/** The `[id]` part of an address. Checked here, so a malformed one never reaches the database. */
export const parseId = async (params) => parseInput(idParams, await params).id;

// Counts real bytes: Content-Length is client-supplied and may be absent or false.
export async function readBytes(request, maxBytes) {
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts);
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw payloadTooLarge();
    }
    parts.push(value);
  }
}
