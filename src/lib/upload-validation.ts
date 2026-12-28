/** Check the actual stream, including requests without Content-Length. */
export async function readUploadFiles(
  request: Request,
  field: string,
  maxFiles: number,
  maxBytes: number
): Promise<File[] | null> {
  const type = request.headers.get('content-type') || '';
  // Allow bounded multipart headers in addition to the aggregate file limit.
  const limit = maxBytes + 64 * 1024;
  if (
    !request.body ||
    !/^multipart\/form-data\s*;/i.test(type) ||
    Number(request.headers.get('content-length')) > limit
  )
    return null;

  let received = 0;
  const bounded = request.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        received += chunk.byteLength;
        if (received > limit) throw new RangeError('Upload too large');
        controller.enqueue(chunk);
      },
    })
  );
  try {
    const data = await new Response(bounded, {
      headers: { 'Content-Type': type },
    }).formData();
    const files: File[] = [];
    let total = 0;
    for (const [key, file] of data) {
      if (
        key !== field ||
        !(file instanceof File) ||
        !file.size ||
        files.length === maxFiles
      )
        return null;
      total += file.size;
      if (total > maxBytes) return null;
      files.push(file);
    }
    return files.length ? files : null;
  } catch {
    return null;
  }
}

/** Require an allowed raster MIME type and a matching file signature. */
export async function rasterExtension(file: File): Promise<string | null> {
  const bytes = new Uint8Array(await file.slice(0, 256).arrayBuffer());
  const starts = (signature: number[]) =>
    signature.every((n, i) => bytes[i] === n);
  const tag = (i: number) => String.fromCharCode(...bytes.subarray(i, i + 4));
  switch (file.type) {
    case 'image/jpg':
    case 'image/jpeg':
      return starts([0xff, 0xd8, 0xff]) ? 'jpg' : null;
    case 'image/png':
      return starts([137, 80, 78, 71, 13, 10, 26, 10]) && tag(12) === 'IHDR'
        ? 'png'
        : null;
    case 'image/gif':
      return /^GIF8[79]a$/.test(String.fromCharCode(...bytes.subarray(0, 6)))
        ? 'gif'
        : null;
    case 'image/webp':
      return tag(0) === 'RIFF' &&
        tag(8) === 'WEBP' &&
        ['VP8 ', 'VP8L', 'VP8X'].includes(tag(12))
        ? 'webp'
        : null;
    case 'image/avif':
    case 'image/heic':
    case 'image/heif': {
      if (tag(4) !== 'ftyp' || bytes.length < 16) return null;
      const size = new DataView(bytes.buffer).getUint32(0);
      if (size < 16 || size > file.size || size % 4 !== 0) return null;
      const brands = new Set([tag(8)]);
      for (let i = 16; i + 4 <= Math.min(bytes.length, size); i += 4)
        brands.add(tag(i));
      if (file.type === 'image/avif')
        return brands.has('avif') || brands.has('avis') ? 'avif' : null;
      const heic = ['heic', 'heix', 'hevc', 'hevx'].some((b) => brands.has(b));
      if (file.type === 'image/heic') return heic ? 'heic' : null;
      return heic || brands.has('mif1') || brands.has('msf1') ? 'heif' : null;
    }
    default:
      return null;
  }
}
