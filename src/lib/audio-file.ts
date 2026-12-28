/** Limits for a sound reference, shared by the studio and the upload route. */
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
/** The models accept clips of 2 to 30 seconds. */
export const MIN_AUDIO_SECONDS = 2;
export const MAX_AUDIO_SECONDS = 30;

/** 'mp3' or 'wav' according to the file's first bytes, otherwise null. */
export function audioExtension(bytes: Uint8Array): 'mp3' | 'wav' | null {
  const text = (from: number, to: number) =>
    String.fromCharCode(...bytes.subarray(from, to));
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') return 'wav';
  if (text(0, 3) === 'ID3') return 'mp3';
  // An MPEG frame header: 11 sync bits, then layer III.
  if (bytes[0] === 0xff && (bytes[1] & 0xe6) === 0xe2) return 'mp3';
  return null;
}
