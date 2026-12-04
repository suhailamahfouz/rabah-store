import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';
import { hasValidImageSignature, imageExtension, isSupportedImageMetadata } from '../utils/image-signature.js';

/** Same limit the checkout page shows to customers. */
export const MAX_PROOF_BYTES = 5 * 1024 * 1024;

function fileFilter(_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) {
  if (!isSupportedImageMetadata(file.mimetype, file.originalname)) {
    cb(AppError.badRequest('Only supported image files are accepted as payment proof'));
    return;
  }
  cb(null, true);
}

/**
 * Payment-proof upload. Memory storage keeps the file out of the public
 * `uploads/public` directory; the proof handler stores the bytes in MongoDB.
 */
export const paymentProofUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PROOF_BYTES,
    files: 1,
    fields: 2,
    parts: 3,
  },
  fileFilter,
});

export function proofExtension(file: Express.Multer.File): string {
  const extension = imageExtension(file.mimetype);
  if (extension) return extension.slice(1);
  const filenameExtension = file.originalname.slice(file.originalname.lastIndexOf('.') + 1).toLowerCase();
  return filenameExtension === 'heic' || filenameExtension === 'heif' ? filenameExtension : 'bin';
}

/** Reject MIME spoofing before a payment proof is ever persisted. */
export function hasValidProofSignature(file: Express.Multer.File): boolean {
  return hasValidImageSignature(file.mimetype, file.originalname, file.buffer);
}

export function handleUploadError(err: unknown, _req: Request, res: Response, next: NextFunction) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(AppError.badRequest(`File is too large. Maximum size is 5 MB`));
    }
    return next(AppError.badRequest('Upload failed'));
  }
  next(err);
}
