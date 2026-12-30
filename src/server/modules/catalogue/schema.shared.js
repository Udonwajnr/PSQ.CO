import { z } from "zod";
import { getServerEnv } from "@/config/env";

export { idSchema } from "@/server/http/fields";

export const slug = z
  .string()
  .max(140)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lower-case letters, numbers and single hyphens.");
export const text = (max) => z.string().trim().max(max);
export const requiredText = (max) => text(max).min(1, "This is required.");

/**
 * Files in public/images, or the store's own Cloudinary account once
 * CLOUDINARY_CLOUD_NAME is set. next/image refuses any other host, so an
 * unchecked address would break the page that shows it.
 */
export function isAllowedImageUrl(url) {
  if (/^\/images\/[\w-]+(\/[\w-]+)*\.(webp|avif|jpe?g|png)$/.test(url)) return true;
  const cloud = getServerEnv().CLOUDINARY_CLOUD_NAME;
  return Boolean(cloud) && URL.canParse(url) && url.startsWith(`https://res.cloudinary.com/${cloud}/`);
}

export const imageFields = {
  url: z
    .string()
    .max(500)
    .refine(isAllowedImageUrl, "Use a file in /images/ or the store's Cloudinary account."),
  alt: text(300).default(""),
  publicId: text(200).nullable().default(null),
};
