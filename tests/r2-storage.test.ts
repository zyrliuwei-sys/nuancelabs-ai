import assert from 'node:assert/strict';
import { test } from 'node:test';

import { r2FromSettings } from '@/core/storage/r2';
import { privateImageKey } from '@/modules/storage/service';

const settings = {
  r2_bucket_name: 'test-images',
  r2_use_binding: 'true',
  r2_upload_path: 'uploads',
};

test('native R2 uses the configured bucket and isolates private uploads by owner', async (t) => {
  const objects = new Map<string, Uint8Array>();
  const runtime = globalThis as typeof globalThis & { __CF_ENV__?: unknown };
  const previous = runtime.__CF_ENV__;
  t.after(() => {
    runtime.__CF_ENV__ = previous;
  });
  runtime.__CF_ENV__ = {
    R2_BUCKET_NAME: settings.r2_bucket_name,
    BUCKET: {
      async put(key: string, body: Uint8Array) {
        objects.set(key, body);
      },
      async head(key: string) {
        return objects.has(key) ? {} : null;
      },
      async get(key: string) {
        const body = objects.get(key);
        return body ? new Response(new Uint8Array(body)) : null;
      },
    },
  };
  const provider = r2FromSettings(settings)!;
  const key = privateImageKey('owner', 'file.png');
  const body = Buffer.from('test');
  const result = await provider.uploadFile({ key, body });
  assert.equal(result.success, true);
  assert.equal(result.url, undefined);
  assert.equal(await provider.exists({ key }), true);
  const own = await provider.readPrivateFile(key);
  assert.equal(await new Response(own).text(), 'test');
  assert.equal(
    await provider.readPrivateFile(privateImageKey('other', 'file.png')),
    null
  );
  assert.equal(
    (await provider.uploadFile({ key, body, bucket: 'other' })).success,
    false
  );
  assert.equal(objects.size, 1);
  assert.throws(
    () => r2FromSettings({ ...settings, r2_bucket_name: 'other' }),
    /BUCKET/
  );
  const publicProvider = r2FromSettings({
    ...settings,
    r2_domain: 'https://cdn.example.test/',
  })!;
  assert.equal(
    publicProvider.getPublicUrl({ key: 'file.png' }),
    'https://cdn.example.test/uploads/file.png'
  );
});

test('legacy S3 mode still requires keys and never selects a binding implicitly', () => {
  const legacy = {
    r2_bucket_name: 'legacy',
    r2_endpoint: 'https://s3.example.test',
  };
  assert.equal(r2FromSettings(legacy), null);
  const provider = r2FromSettings({
    ...legacy,
    r2_access_key: 'test',
    r2_secret_key: 'test',
  });
  assert.equal(
    provider?.getPublicUrl({ key: 'file.png' }),
    'https://s3.example.test/legacy/uploads/file.png'
  );
});
