import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { encryptSecret } from '../src/lib/crypto';
import { safeInternalPath } from '../src/lib/redirect';
import {
  applyResponseHeaders,
  foreignSessionWrite,
} from '../src/lib/request-security';
import { jsonLd, publicPageHead } from '../src/lib/seo';
import { rasterExtension, readUploadFiles } from '../src/lib/upload-validation';

test('public page metadata uses the current path and a single origin', () => {
  const { links, meta } = publicPageHead('/about', 'About', 'Studio overview');
  const canonical = links.find((l) => l.rel === 'canonical')!.href;
  assert.equal(new URL(canonical).pathname, '/about');
  assert.deepEqual(
    links.filter((l) => l.rel === 'alternate').map((l) => l.href),
    [canonical, canonical]
  );
  assert.equal(meta.find((t) => t.property === 'og:url')?.content, canonical);
  assert.ok(
    meta
      .find((t) => t.name === 'twitter:image')
      ?.content?.endsWith('/brand/share.png')
  );
  const article = { headline: 'Clay < paper & ink' };
  const script = jsonLd(article);
  assert.equal(script.children.includes('<'), false);
  assert.deepEqual(JSON.parse(script.children), article);
});

test('normalized redirect paths stay local and retain query and fragment', () => {
  assert.equal(
    safeInternalPath('/settings/../about?q=a#guide'),
    '/about?q=a#guide'
  );
  assert.equal(safeInternalPath('/settings/../sign-in'), null);
  assert.equal(safeInternalPath('/settings/..//example.test'), null);
  assert.equal(safeInternalPath('/\\example.test'), null);
});

test('browser session writes respect the requesting origin and private responses are not cached', () => {
  const write = (path: string, origin: string) =>
    new Request('https://app.example' + path, {
      method: 'POST',
      headers: { cookie: 'test=1', origin },
    });
  assert.equal(
    foreignSessionWrite(write('/api/generations', 'https://other.example')),
    true
  );
  assert.equal(
    foreignSessionWrite(write('/api/generations', 'https://app.example')),
    false
  );
  assert.equal(
    foreignSessionWrite(
      write('/api/payment/notify/stripe', 'https://provider.example')
    ),
    false
  );
  const res = Response.json({});
  applyResponseHeaders(res, '/api/user/info');
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
});

test('the public origin is accepted behind a proxy that ends HTTPS', () => {
  const before = process.env.VITE_APP_URL;
  const foreign = (origin: string) =>
    foreignSessionWrite(
      new Request('http://app.example/api/generations', {
        method: 'POST',
        headers: { cookie: 'test=1', origin },
      })
    );
  try {
    process.env.VITE_APP_URL = 'https://app.example';
    assert.equal(foreign('https://app.example'), false);
    assert.equal(foreign('https://other.example'), true);
    assert.equal(foreign('https://app.example.evil.test'), true);
    assert.equal(foreign('null'), true);
    process.env.VITE_APP_URL = 'http://localhost:3000';
    assert.equal(foreign('http://localhost:3000'), true);
  } finally {
    if (before === undefined) delete process.env.VITE_APP_URL;
    else process.env.VITE_APP_URL = before;
  }
});

test('file signature and allowed image MIME must agree', async () => {
  const data = readFileSync('public/favicon-96.png');
  assert.equal(
    await rasterExtension(new File([data], 'a.png', { type: 'image/png' })),
    'png'
  );
  assert.equal(
    await rasterExtension(new File([data], 'a.webp', { type: 'image/webp' })),
    null
  );
  assert.equal(
    await rasterExtension(
      new File(['sample text'], 'bad.png', { type: 'image/png' })
    ),
    null
  );
  assert.equal(
    await rasterExtension(new File([data], 'a.svg', { type: 'image/svg+xml' })),
    null
  );
  assert.equal(
    await rasterExtension(
      new File(
        [readFileSync('public/imgs/scenes/train.webp')],
        'preview.webp',
        { type: 'image/webp' }
      )
    ),
    'webp'
  );
});

test('multipart streams enforce field, count, aggregate and wire limits without a length header', async () => {
  async function upload(...sizes: number[]) {
    const body = new FormData();
    for (const n of sizes)
      body.append('files', new File([new Uint8Array(n)], 'a.png'));
    // Exercise an incoming byte stream, not a client-side FormData encoder.
    const encoded = new Response(body);
    return new Request('https://app.example/api/storage/upload-image', {
      method: 'POST',
      headers: encoded.headers,
      body: await encoded.arrayBuffer(),
    });
  }
  assert.equal(
    (await readUploadFiles(await upload(2, 2), 'files', 2, 4))?.length,
    2
  );
  assert.equal(await readUploadFiles(await upload(2, 2), 'files', 1, 4), null);
  assert.equal(await readUploadFiles(await upload(2, 3), 'files', 2, 4), null);
  assert.equal(await readUploadFiles(await upload(1), 'file', 1, 4), null);
  assert.equal(await readUploadFiles(await upload(70000), 'files', 1, 4), null);
});

test('production refuses to save plaintext credentials when the encryption key is missing', async () => {
  const oldEnv = process.env;
  try {
    process.env = { ...oldEnv, NODE_ENV: 'production' };
    delete process.env.CONFIG_ENCRYPTION_KEY;
    await assert.rejects(encryptSecret('sample'), /CONFIG_ENCRYPTION_KEY/);
    assert.equal(await encryptSecret(''), '');
  } finally {
    process.env = oldEnv;
  }
});
