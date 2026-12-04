const MIME_TYPES = new Map<string, string>([
  ['image/jpg', 'image/jpeg'],
  ['image/pjpeg', 'image/jpeg'],
]);

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/heic': '.heic',
  'image/heif': '.heif',
};

const EXTENSION_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
};

export function detectImageMime(bytes: Buffer): string | undefined {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (bytes.length >= 6) {
    const header = bytes.subarray(0, 6).toString('ascii');
    if (header === 'GIF87a' || header === 'GIF89a') return 'image/gif';
  }
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (bytes.length < 12 || bytes.subarray(4, 8).toString('ascii') !== 'ftyp') return undefined;

  const brand = bytes.subarray(8, 12).toString('ascii').toLowerCase();
  if (brand === 'avif' || brand === 'avis') return 'image/avif';
  if (['heic', 'heix', 'hevc', 'hevx'].includes(brand)) return 'image/heic';
  if (['mif1', 'msf1', 'heim', 'heis'].includes(brand)) return 'image/heif';
  return undefined;
}

export function isSupportedImageMetadata(mimeType: string, filename: string): boolean {
  const normalizedMime = MIME_TYPES.get(mimeType.toLowerCase()) ?? mimeType.toLowerCase();
  if (normalizedMime === 'application/octet-stream') {
    const extension = filename.slice(filename.lastIndexOf('.')).toLowerCase();
    return extension === '.heic' || extension === '.heif';
  }
  return Object.hasOwn(MIME_EXTENSIONS, normalizedMime);
}

export function hasValidImageSignature(mimeType: string, filename: string, bytes: Buffer): boolean {
  const detectedMime = detectImageMime(bytes);
  if (!detectedMime) return false;

  const normalizedMime = MIME_TYPES.get(mimeType.toLowerCase()) ?? mimeType.toLowerCase();
  if (normalizedMime === 'application/octet-stream') {
    const extension = filename.slice(filename.lastIndexOf('.')).toLowerCase();
    return (extension === '.heic' || extension === '.heif') && detectedMime === EXTENSION_TYPES[extension];
  }
  return detectedMime === normalizedMime;
}

export function imageExtension(mimeType: string): string | undefined {
  const normalizedMime = MIME_TYPES.get(mimeType.toLowerCase()) ?? mimeType.toLowerCase();
  return MIME_EXTENSIONS[normalizedMime];
}
