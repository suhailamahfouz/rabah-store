import assert from 'node:assert/strict';
import test from 'node:test';
import { detectImageMime, hasValidImageSignature, isSupportedImageMetadata } from './image-signature.js';

const signatures: Array<[string, string, number[]]> = [
  ['image/jpeg', 'photo.jpg', [0xff, 0xd8, 0xff]],
  ['image/png', 'photo.png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ['image/webp', 'photo.webp', [0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]],
  ['image/gif', 'photo.gif', [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]],
  ['image/avif', 'photo.avif', [0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66]],
  ['image/heic', 'photo.heic', [0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]],
  ['image/heif', 'photo.heif', [0, 0, 0, 0, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x69, 0x66, 0x31]],
];

test('detects supported image formats and matches declared MIME types', () => {
  for (const [mime, filename, signature] of signatures) {
    const bytes = Buffer.from(signature);
    assert.equal(detectImageMime(bytes), mime, filename);
    assert.equal(isSupportedImageMetadata(mime, filename), true, filename);
    assert.equal(hasValidImageSignature(mime, filename, bytes), true, filename);
  }
});

test('rejects spoofed MIME types, malformed bytes, and unsupported formats', () => {
  const png = Buffer.from(signatures[1][2]);
  assert.equal(hasValidImageSignature('image/jpeg', 'photo.jpg', png), false);
  assert.equal(hasValidImageSignature('image/png', 'photo.png', Buffer.from('not an image')), false);
  assert.equal(isSupportedImageMetadata('image/svg+xml', 'photo.svg'), false);
});

test('accepts octet-stream HEIC/HEIF only when the file signature and extension agree', () => {
  const heic = Buffer.from(signatures[5][2]);
  assert.equal(isSupportedImageMetadata('application/octet-stream', 'photo.heic'), true);
  assert.equal(hasValidImageSignature('application/octet-stream', 'photo.heic', heic), true);
  assert.equal(hasValidImageSignature('application/octet-stream', 'photo.heif', heic), false);
  assert.equal(isSupportedImageMetadata('application/octet-stream', 'photo.jpg'), false);
});
