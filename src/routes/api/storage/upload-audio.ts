import { createFileRoute } from '@tanstack/react-router';

import { getAuth } from '@/core/auth';
import { getStorage } from '@/modules/storage/service';
import { audioExtension, MAX_AUDIO_BYTES } from '@/lib/audio-file';
import { md5 } from '@/lib/hash';
import { enforceMinIntervalRateLimit } from '@/lib/rate-limit';
import { respData, respErr } from '@/lib/resp';

const TOO_LARGE = 'Sound files can be up to 10 MB';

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

    const declared = Number(request.headers.get('content-length') || 0);
    if (declared > MAX_AUDIO_BYTES + 64 * 1024) return respErr(TOO_LARGE);
    const file = (await request.formData()).get('file');
    if (!(file instanceof File)) return respErr('No file provided');
    if (file.size > MAX_AUDIO_BYTES) return respErr(TOO_LARGE);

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
  } catch (error) {
    console.error('upload audio failed:', error);
    return respErr('Upload failed');
  }
}

export const Route = createFileRoute('/api/storage/upload-audio')({
  server: { handlers: { POST } },
});
