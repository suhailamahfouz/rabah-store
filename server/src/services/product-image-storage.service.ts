import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { hasValidImageSignature, imageExtension, isSupportedImageMetadata } from '../utils/image-signature.js';

/** The dashboard uses one protected upload pipeline for every storefront image. */
export type ImageUploadScope = 'products' | 'categories' | 'branding' | 'banners';

export interface CloudinaryImage {
  url: string;
  publicId: string;
}

const MAX_PRODUCT_IMAGES = 20;
const imageFilenameExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif', '.heic', '.heif']);
const scopes = new Set<ImageUploadScope>(['products', 'categories', 'branding', 'banners']);

function extensionFor(mimeType: string): string | undefined {
  return imageExtension(mimeType);
}

function hasSupportedFilenameExtension(filename: string): boolean {
  const extension = filename.slice(filename.lastIndexOf('.')).toLowerCase();
  return imageFilenameExtensions.has(extension);
}

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_UPLOAD_MB * 1024 * 1024,
    files: MAX_PRODUCT_IMAGES,
    fields: 5,
    parts: MAX_PRODUCT_IMAGES + 10,
  },
  fileFilter: (_req, file, callback) => {
    if (!isSupportedImageMetadata(file.mimetype, file.originalname)) {
      callback(AppError.badRequest('Only supported image files are allowed'));
      return;
    }
    callback(null, true);
  },
});

export function getUploadedImageFiles(req: Request): Express.Multer.File[] {
  return Array.isArray(req.files) ? req.files : [];
}

/** Parses `images` only; the browser never submits a Cloudinary URL or id. */
export function handleImageUpload(req: Request, res: Response, next: NextFunction): void {
  imageUpload.array('images', MAX_PRODUCT_IMAGES)(req, res, (error: unknown) => {
    if (error) return next(error);
    next();
  });
}

export function validateImageUploads(req: Request, _res: Response, next: NextFunction): void {
  const files = getUploadedImageFiles(req);
  if (!files.length) return next(AppError.badRequest('At least one image is required'));
  if (files.some((file) => !hasValidImageSignature(file.mimetype, file.originalname, file.buffer))) {
    return next(AppError.badRequest('One or more files are not valid images'));
  }
  next();
}

export function uploadScope(value: unknown, fallback: ImageUploadScope = 'products'): ImageUploadScope {
  if (value == null || value === '') return fallback;
  if (typeof value === 'string' && scopes.has(value as ImageUploadScope)) return value as ImageUploadScope;
  throw AppError.badRequest('Invalid image upload scope');
}

function signedParams(params: Record<string, string | number>, secret: string): string {
  const value = Object.entries(params)
    .filter(([, entry]) => entry !== '' && entry !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, entry]) => `${key}=${entry}`)
    .join('&');
  return crypto.createHash('sha1').update(`${value}${secret}`).digest('hex');
}

function cloudinaryFolder(scope: ImageUploadScope): string {
  return `rabah-store/${scope}`;
}

function localFolder(scope: ImageUploadScope): string {
  const base = path.resolve(env.UPLOAD_DIR, 'public', scope);
  // Ensure the directory exists
  if (!fs.existsSync(base)) {
    fs.mkdirSync(base, { recursive: true });
  }
  return base;
}

function imagePublicId(): string {
  // Generated server-side so a client cannot overwrite an arbitrary asset.
  return `asset-${crypto.randomUUID()}`;
}

export async function uploadImages(files: Express.Multer.File[], scope: ImageUploadScope): Promise<{ url: string; publicId: string }[]> {
  if (env.cloudinary) {
    const cloudinary = env.cloudinary;
    const folder = cloudinaryFolder(scope);
    return Promise.all(files.map(async (file) => {
      const timestamp = Math.floor(Date.now() / 1000);
      const publicId = imagePublicId();
      const signature = signedParams({ folder, public_id: publicId, timestamp }, cloudinary.apiSecret);
      const form = new FormData();
      // Copy Buffer into an ArrayBuffer-backed typed array for the DOM Blob type.
      const bytes = new Uint8Array(file.buffer.byteLength);
      bytes.set(file.buffer);
      form.set('file', new Blob([bytes], { type: file.mimetype }), `${publicId}${extensionFor(file.mimetype) ?? (hasSupportedFilenameExtension(file.originalname) ? file.originalname.slice(file.originalname.lastIndexOf('.')) : '')}`);
      form.set('api_key', cloudinary.apiKey);
      form.set('timestamp', String(timestamp));
      form.set('folder', folder);
      form.set('public_id', publicId);
      form.set('signature', signature);
      const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`, {
        method: 'POST',
        body: form,
      });
      if (!response.ok) throw new AppError(502, 'Cloudinary could not store the image', 'MEDIA_UPLOAD_FAILED');
      const data = await response.json() as { secure_url?: unknown; public_id?: unknown };
      if (typeof data.secure_url !== 'string' || typeof data.public_id !== 'string') {
        throw new AppError(502, 'Cloudinary returned an invalid image response', 'MEDIA_UPLOAD_FAILED');
      }
      return { url: data.secure_url, publicId: data.public_id };
    }));
  }

  if (env.isProd) {
    throw new AppError(503, 'Product media storage is not configured', 'MEDIA_STORAGE_UNAVAILABLE');
  }

  const folder = localFolder(scope);
  const publicId = `asset-${crypto.randomUUID()}`;
  return Promise.all(files.map(async (file) => {
    const ext = extensionFor(file.mimetype) ?? (hasSupportedFilenameExtension(file.originalname) ? file.originalname.slice(file.originalname.lastIndexOf('.')) : '.bin');
    const filename = `${publicId}${ext}`;
    const destPath = path.join(folder, filename);
    // Write the buffer to disk
    await fs.promises.writeFile(destPath, file.buffer);
    // Return a local URL compatible with the public /media proxy
    return { url: `/media/${scope}/${filename}`, publicId: filename };
  }));
}

function isManagedPublicId(publicId: string): boolean {
  return /^rabah-store\/(products|categories|branding|banners)\/asset-[0-9a-f-]{36}$/i.test(publicId);
}

/** Best-effort cleanup after MongoDB no longer references the cloud asset. */
export async function removeCloudinaryImages(publicIds: Iterable<string | null | undefined>): Promise<void> {
  const cloudinary = env.cloudinary;
  if (!cloudinary) return;
  const assets = [...new Set([...publicIds].filter((entry): entry is string => typeof entry === 'string' && isManagedPublicId(entry)))];
  await Promise.all(assets.map(async (publicId) => {
    try {
      const timestamp = Math.floor(Date.now() / 1000);
      const form = new FormData();
      form.set('public_id', publicId);
      form.set('api_key', cloudinary.apiKey);
      form.set('timestamp', String(timestamp));
      form.set('signature', signedParams({ public_id: publicId, timestamp }, cloudinary.apiSecret));
      const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/destroy`, {
        method: 'POST',
        body: form,
      });
      if (!response.ok) console.error('Unable to remove replaced Cloudinary image', { publicId });
    } catch (error) {
      // The database already points at the new asset. Retain no credentials in logs.
      console.error('Unable to remove replaced Cloudinary image', { publicId, name: error instanceof Error ? error.name : 'Error' });
    }
  }));
}

// Backward-compatible names keep the existing product route and integrations stable.
export const handleProductImageUpload = handleImageUpload;
export const validateProductImageUploads = validateImageUploads;
export const getUploadedProductImageFiles = getUploadedImageFiles;
export { MAX_PRODUCT_IMAGES };
