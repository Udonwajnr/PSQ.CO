import { authenticate } from "@/server/auth/session";
import { createRouteHandler } from "@/server/http/route-handler";
import { readBytes } from "@/server/http/validate";
import { PHOTO_MAX_BYTES, readPhoto, removePhoto, savePhoto } from "@/server/modules/identity";
import { limitAttempts } from "@/server/security/rate-limit";

/** The caller's own photo, as an image. Its address changes with every new photo. */
export const GET = createRouteHandler(async (request) => {
  const data = await readPhoto(await authenticate(request));
  return new Response(data, {
    headers: { "content-type": "image/webp", "cache-control": "private, max-age=86400" },
  });
});

/** The body is the picture itself. */
export const PUT = createRouteHandler(async (request) => {
  const actor = await authenticate(request);
  await limitAttempts(request.headers, "upload", actor.id);
  return savePhoto(actor, await readBytes(request, PHOTO_MAX_BYTES));
});

export const DELETE = createRouteHandler(async (request) => removePhoto(await authenticate(request)));
