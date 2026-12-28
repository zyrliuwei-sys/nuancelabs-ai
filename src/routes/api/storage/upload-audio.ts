import { createFileRoute } from '@tanstack/react-router';

import { getAuth } from '@/core/auth';
import { getStorage } from '@/modules/storage/service';
import { audioExtension, MAX_AUDIO_BYTES } from '@/lib/audio-file';
import { md5 } from '@/lib/hash';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr } from '@/lib/resp';
import { readUploadFiles } from '@/lib/upload-validation';

const TOO_LARGE = 'Upload one MP3 or WAV file up to 10 MB';

// One MP3 or WAV per request. The type comes from the file's own bytes, never
// from the name or MIME type the client sent.
async function POST({ request }: { request: Request }) {
  const limit = { intervalMs: 1000, keyPrefix: 'upload-audio' };
  const limited = enforceMinIntervalRateLimit(request, limit);
  if (limited) return limited;

  try {
    const session = await getAuth().api.getSession({
      headers: request.headers,
    });
    if (!session?.user) return respErr('Unauthorized');
    const userLimited = enforceMinIntervalRateLimit(request, {
      ...limit,
      extraKey: session.user.id,
    });
    if (userLimited) return userLimited;

    const files = await readUploadFiles(request, 'file', 1, MAX_AUDIO_BYTES);
    if (!files) return respErr(TOO_LARGE);
    const [file] = files;
    const body = new Uint8Array(await file.arrayBuffer());
    const extension = audioExtension(body);
    if (!extension) return respErr('Use an MP3 or WAV file');

    // The model fetches the file, so it has to have a public address.
    const storage = await getStorage();
    const key = `${md5(body)}.${extension}`;
    if (!storage?.getPublicUrl({ key }))
      return respErr('Uploads are not available right now');
    const result = await storage.uploadFile({
      body,
      key,
      contentType: extension === 'mp3' ? 'audio/mpeg' : 'audio/wav',
      disposition: 'inline',
    });
    if (!result.success || !result.url) return respErr('Upload failed');
    return respData({ url: result.url });
  } catch {
    return respErr('Upload failed');
  }
}

export const Route = createFileRoute('/api/storage/upload-audio')({
  server: { handlers: { POST } },
});
