import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createFileRoute } from '@tanstack/react-router';

import { getAuth } from '@/core/auth';
import { envConfigs } from '@/config';
import {
  getStorage,
  privateImageKey,
  readPrivateImage,
} from '@/modules/storage/service';
import { md5 } from '@/lib/hash';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr } from '@/lib/resp';

// Raster formats only. SVG can carry script and would run on whatever origin
// serves it, so it is not accepted from users.
const extFromMime = (mimeType: string) => {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/avif': 'avif',
    'image/heic': 'heic',
    'image/heif': 'heif',
  };
  return map[mimeType] || '';
};

// Cap for the no-storage local-disk fallback (dev). Configurable via INLINE_IMAGE_MAX_KB.
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
// Per request: bounds memory (formData() buffers the whole body) and storage use.
const MAX_FILES_PER_REQUEST = 10;
const MAX_REQUEST_BYTES = 20 * 1024 * 1024;

const INLINE_MAX_BYTES =
  (Number(envConfigs.inline_image_max_kb) || 10240) * 1024;

// Private uploads are only readable by their owner. Never accept a bucket
// path or a user ID from the client, even for a signed-in request.
async function GET({ request }: { request: Request }) {
  const file = new URL(request.url).searchParams.get('file') ?? '';
  const ext = /^[a-f0-9]{32}\.(jpg|png|webp|gif|avif|heic|heif)$/.exec(
    file
  )?.[1];
  if (!ext) return new Response(null, { status: 404 });
  // Browsers load several thumbnails at once. Limit repeats of each file.
  const limit = { intervalMs: 100, keyPrefix: `read-private-image:${file}` };
  const limited = enforceMinIntervalRateLimit(request, limit);
  if (limited) return limited;
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session?.user) return new Response(null, { status: 401 });
  const userLimited = enforceMinIntervalRateLimit(request, {
    ...limit,
    extraKey: session.user.id,
  });
  if (userLimited) return userLimited;
  const body = await readPrivateImage(session.user.id, file);
  if (!body) return new Response(null, { status: 404 });
  return new Response(body, {
    headers: {
      'Content-Type': `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
}

async function POST({ request }: { request: Request }) {
  const limited = enforceMinIntervalRateLimit(request, {
    intervalMs: 1000,
    keyPrefix: 'upload-image',
  });
  if (limited) return limited;

  try {
    const auth = getAuth();
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) return respErr('Unauthorized');

    // Per account too: one user can't sidestep the IP bucket by switching networks.
    const userLimited = enforceMinIntervalRateLimit(request, {
      intervalMs: 1000,
      keyPrefix: 'upload-image',
      extraKey: session.user.id,
    });
    if (userLimited) return userLimited;

    // Refuse oversized bodies before buffering them, when the size is declared.
    const declared = Number(request.headers.get('content-length') || 0);
    if (declared > MAX_REQUEST_BYTES + 64 * 1024) {
      return respErr('Upload is larger than 20MB in total');
    }

    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    if (!files.length) return respErr('No files provided');
    if (files.length > MAX_FILES_PER_REQUEST) {
      return respErr(`At most ${MAX_FILES_PER_REQUEST} files per upload`);
    }
    if (files.reduce((sum, f) => sum + f.size, 0) > MAX_REQUEST_BYTES) {
      return respErr('Upload is larger than 20MB in total');
    }

    const storage = await getStorage();
    const uploadResults: Array<{
      url: string;
      key: string;
      filename: string;
      deduped: boolean;
    }> = [];

    for (const file of files) {
      // The extension (and so how the file is served) comes only from this
      // allow-list — never from the client-supplied file name.
      const ext = extFromMime(file.type);
      if (!ext) {
        return respErr(`File ${file.name} is not a supported image type`);
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return respErr(`File ${file.name} is larger than 10MB`);
      }

      const arrayBuffer = await file.arrayBuffer();
      const body = new Uint8Array(arrayBuffer);

      const digest = md5(body);
      const filename = `${digest}.${ext}`;
      const isPrivate = storage && !storage.getPublicUrl({ key: filename });
      const objectKey = isPrivate
        ? privateImageKey(session.user.id, filename)
        : filename;
      const previewUrl = isPrivate
        ? `/api/storage/upload-image?file=${filename}`
        : undefined;

      // No storage configured → persist to public/uploads and return a short
      // local URL. Avoids inlining a giant base64 data URL into DB columns (some
      // are varchar(255)). Configure R2 (admin → Storage) for production.
      if (!storage) {
        // Cloudflare Workers have no writable filesystem — fail clearly
        // instead of with an opaque fs error.
        if ((globalThis as any).__CF_ENV__) {
          return respErr(
            'Storage is not configured. Set up R2 in Admin → Settings → Storage.'
          );
        }
        if (body.length > INLINE_MAX_BYTES) {
          const limitKb = Math.round(INLINE_MAX_BYTES / 1024);
          return respErr(
            `Image too large (${(body.length / 1024).toFixed(0)}KB > ${limitKb}KB). Configure storage or use a smaller image.`
          );
        }
        const dir = path.join(process.cwd(), 'public', 'uploads');
        await mkdir(dir, { recursive: true });
        await writeFile(path.join(dir, objectKey), body);
        uploadResults.push({
          url: `/uploads/${objectKey}`,
          key: `uploads/${objectKey}`,
          filename: file.name,
          deduped: false,
        });
        continue;
      }

      const exists = await storage.exists({ key: objectKey });
      if (exists) {
        const publicUrl =
          previewUrl ?? storage.getPublicUrl({ key: objectKey });
        if (publicUrl) {
          uploadResults.push({
            url: publicUrl,
            key: objectKey,
            filename: file.name,
            deduped: true,
          });
          continue;
        }
      }

      const result = await storage.uploadFile({
        body,
        key: objectKey,
        contentType: file.type,
        disposition: 'inline',
      });

      const url = previewUrl ?? result.url;
      if (!result.success || !url) {
        return respErr(result.error || 'Upload failed');
      }

      uploadResults.push({
        url,
        key: result.key || objectKey,
        filename: file.name,
        deduped: false,
      });
    }

    return respData({
      urls: uploadResults.map((r) => r.url),
      results: uploadResults,
    });
  } catch (e: any) {
    console.error('upload image failed:', e);
    return respErr(e?.message || 'upload image failed');
  }
}

export const Route = createFileRoute('/api/storage/upload-image')({
  server: {
    handlers: { GET, POST },
  },
});
