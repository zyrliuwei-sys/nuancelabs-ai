import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { eq } from 'drizzle-orm';

const directory = await mkdtemp(join(tmpdir(), 'generations-test-'));
Object.assign(process.env, {
  DATABASE_PROVIDER: 'sqlite',
  DATABASE_URL: `file:${directory}/test.db`,
  AUTH_SECRET: 'isolated-generations-test-secret',
  NODE_ENV: 'test',
  VITE_APP_URL: 'http://localhost:3000',
});
execFileSync(
  process.execPath,
  [
    'node_modules/drizzle-kit/bin.cjs',
    'push',
    '--dialect=sqlite',
    '--schema=./src/config/db/schema.sqlite.ts',
    `--url=${process.env.DATABASE_URL}`,
    '--force',
  ],
  { stdio: 'pipe', env: process.env }
);
const { db } = await import('../src/core/db');
const { aiTask, user } = await import('../src/config/db/schema');
const { getBalance, grant } = await import('../src/modules/credits/service');
const { saveConfigs } = await import('../src/modules/config/service');
const { findTask, updateTask, AITaskStatus } =
  await import('../src/modules/ai-tasks/service');
const {
  CREDIT_MULTIPLIER,
  generationCredits,
  longestClip,
  GENERATION_MODELS,
  buildModelInput,
  modelEndpoint,
} = await import('../src/config/generation-models');
const { startGenerations, refreshGeneration, toView } =
  await import('../src/server/generations/service');
const { InputReviewError } =
  await import('../src/server/generations/moderation');
const startGeneration = async (id: string, body: any) =>
  (await startGenerations(id, body))[0];
const { audioExtension } = await import('../src/lib/audio-file');
const { pricingCatalog } = await import('../src/config/pricing');

await saveConfigs({ seeapi_api_key: 'test-key' });

// A scripted SeeAPI. No test reaches the network.
type Call = { method: string; url: string; key?: string; body?: string };
let calls: Call[] = [];
let respond: (call: Call) => Response;
let reviews: Call[] = [];
let assess: (call: Call) => Response;

const cleanText = {
  flagged: false,
  categories: {
    sexual_explicit: { flagged: false, score: 0.01 },
    sexual_suggestive: { flagged: false, score: 0.02 },
    sexual_minors: { flagged: false, score: 0.01 },
  },
};
const cleanImage = {
  flagged: false,
  categories: { nsfw: [], special_care: [] },
};
const cleanVideo = {
  flagged: false,
  output: {
    nsfw_detected: false,
    scope: 'sampled_frames',
    sampling_complete: true,
    checked_frames: 32,
    flagged_frame_count: 0,
    frames: Array.from({ length: 32 }, () => ({
      nsfw_detected: false,
      nsfw: [],
    })),
  },
};
function inference(
  call: Call,
  data?: unknown,
  status = 'succeeded',
  id = 'check_1'
) {
  const { model, endpoint, provider } = JSON.parse(call.body!);
  const clean =
    endpoint === 'text-moderation'
      ? cleanText
      : endpoint === 'video-moderation'
        ? cleanVideo
        : cleanImage;
  return Response.json(
    {
      id,
      object: 'inference',
      model,
      endpoint,
      provider,
      status,
      result:
        status === 'succeeded' ? { type: 'json', data: data ?? clean } : null,
      error: null,
    },
    { status: status === 'processing' ? 202 : 200 }
  );
}
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = String(input?.url ?? input);
  assert.match(url, /^https:\/\/api\.seeapi\.com\//);
  const call = {
    method: init.method,
    url,
    key: init.headers?.['Idempotency-Key'],
    body: init.body,
  };
  if (url.startsWith('https://api.seeapi.com/v1/inferences')) {
    assert.equal(init.headers.Authorization, 'Bearer test-key');
    assert.equal(init.redirect, 'manual');
    reviews.push(call);
    return assess(call);
  }
  calls.push(call);
  return respond(call);
}) as typeof fetch;

after(async () => {
  globalThis.fetch = realFetch;
  await rm(directory, { recursive: true, force: true });
});

const generation = (status: string, assets: unknown[] = []) =>
  Response.json({ generation: { id: 'up_1', status, result: { assets } } });
const accepted = () => generation('processing');
let count = 0;
let userId = '';
beforeEach(async () => {
  calls = [];
  respond = accepted;
  reviews = [];
  assess = (call) => inference(call);
  userId = `creator-${++count}`;
  await db()
    .insert(user)
    .values({ id: userId, name: 'Creator', email: `${userId}@example.test` });
  await grant({ userId, credits: 800 });
});

const veo = {
  mode: 'text-to-video',
  model: 'veo-3-1-lite',
  prompt: 'A paper boat crossing a puddle',
  aspectRatio: '16:9',
  resolution: '720p',
  duration: 8,
};
const reload = async (id: string) => (await findTask(id))!;

test('a run is charged from the catalog, whatever cost the request claims', async () => {
  const view = await startGeneration(userId, { ...veo, credits: 0, cost: 1 });
  assert.equal(view.credits, 320);
  assert.equal(view.status, 'processing');
  assert.equal(await getBalance(userId), 480);
  assert.equal(calls[0].key, view.id);
  assert.deepEqual(JSON.parse(calls[0].body!), {
    model: 'veo-3-1-lite',
    endpoint: 'text-to-video',
    input: {
      prompt: veo.prompt,
      aspect_ratio: '16:9',
      resolution: '720p',
      duration_seconds: 8,
    },
  });
});

test('invalid input and a low balance charge nothing and never reach the provider', async () => {
  for (const change of [
    { model: 'unknown' },
    { mode: 'text-to-image' },
    { prompt: '  ' },
    { prompt: 'x'.repeat(2001) },
    { duration: 600 },
    { duration: '8' },
    { resolution: 'toString' },
    { aspectRatio: '2:1' },
  ])
    await assert.rejects(startGeneration(userId, { ...veo, ...change }));
  await assert.rejects(
    startGeneration(userId, {
      ...veo,
      model: 'seedance-2-5',
      duration: 15,
    }),
    /Insufficient credits/
  );
  assert.equal(calls.length, 0);
  assert.equal(await getBalance(userId), 800);
});

test('a refused run is refunded', async () => {
  respond = () => new Response('{}', { status: 402 });
  const view = await startGeneration(userId, veo);
  assert.equal(view.status, 'failed');
  assert.equal(await getBalance(userId), 800);
});

test('a timeout keeps the task and retries the identical request with the same key', async () => {
  respond = () => {
    throw new Error('timeout');
  };
  const view = await startGeneration(userId, veo);
  assert.equal(view.status, 'pending');
  assert.equal(await getBalance(userId), 480);
  respond = accepted;
  const next = await refreshGeneration(await reload(view.id));
  assert.equal(next.status, 'processing');
  assert.equal(calls[0].key, calls[1].key);
  assert.equal(calls[0].body, calls[1].body);
  assert.equal(await getBalance(userId), 480);
});

test('a run the provider never acknowledged is refunded after the window', async () => {
  respond = () => new Response('{}', { status: 503 });
  const view = await startGeneration(userId, veo);
  await db()
    .update(aiTask)
    .set({ createdAt: new Date(Date.now() - 2 * 3_600_000) })
    .where(eq(aiTask.id, view.id));
  assert.equal(
    (await refreshGeneration(await reload(view.id))).status,
    'failed'
  );
  assert.equal(await getBalance(userId), 800);
});

test('success stores the files and later answers cannot change or refund it', async () => {
  const { id } = await startGeneration(userId, veo);
  const url = 'https://assets.example/clip.mp4';
  respond = () => generation('succeeded', [{ type: 'video', url }]);
  assert.deepEqual((await refreshGeneration(await reload(id))).urls, [url]);
  assert.equal(
    await updateTask({ taskId: id, status: AITaskStatus.FAILED }),
    false
  );
  assert.equal((await reload(id)).status, 'success');
  assert.equal(await getBalance(userId), 480);
});

test('concurrent failure answers refund once', async () => {
  const { id } = await startGeneration(userId, veo);
  respond = () => generation('failed');
  const task = await reload(id);
  await Promise.all([1, 2, 3].map(() => refreshGeneration(task)));
  assert.equal((await reload(id)).status, 'failed');
  assert.equal(await getBalance(userId), 800);
});

test('finishing without a file counts as a failure', async () => {
  const { id } = await startGeneration(userId, veo);
  respond = () => generation('succeeded', []);
  assert.equal((await refreshGeneration(await reload(id))).status, 'failed');
  assert.equal(await getBalance(userId), 800);
});

test('a failed status lookup does not fail the run', async () => {
  const { id } = await startGeneration(userId, veo);
  respond = () => new Response('{}', { status: 404 });
  assert.equal(
    (await refreshGeneration(await reload(id))).status,
    'processing'
  );
  assert.equal(await getBalance(userId), 480);
});

test('source images must be the user own images or site uploads', async () => {
  const still = await startGeneration(userId, {
    ...veo,
    mode: 'text-to-image',
    model: 'nano-banana-2',
    resolution: '1K',
  });
  const url = 'https://assets.example/still.png';
  respond = () => generation('succeeded', [{ type: 'image', url }]);
  await refreshGeneration(await reload(still.id));
  respond = accepted;

  const animate = { ...veo, mode: 'image-to-video' };
  await assert.rejects(startGeneration(userId, animate), /Add an image/);
  await assert.rejects(
    startGeneration(userId, { ...animate, imageUrl: 'http://169.254.169.254/' })
  );
  await db()
    .insert(user)
    .values({ id: `o-${userId}`, name: 'Other', email: `o-${userId}@x.test` });
  await grant({ userId: `o-${userId}`, credits: 800 });
  await assert.rejects(
    startGeneration(`o-${userId}`, { ...animate, sourceTaskId: still.id }),
    /no longer available/
  );

  await startGeneration(userId, { ...animate, sourceTaskId: still.id });
  assert.deepEqual(JSON.parse(calls.at(-1)!.body!).input.input_images, [url]);
});

test('open runs per user are capped', async () => {
  await grant({ userId, credits: 8000 });
  for (let i = 0; i < 8; i++) await startGeneration(userId, veo);
  await assert.rejects(startGeneration(userId, veo), /at a time/);
});

test('credit estimates round up and frames keep the source shape', () => {
  const model = (id: string) => GENERATION_MODELS.find((x) => x.id === id)!;
  assert.equal(
    generationCredits(model('kling-4-0'), { resolution: '720p', duration: 5 }),
    1524
  );
  assert.equal(
    generationCredits(model('seedance-2-5-flash'), {
      resolution: '480p',
      duration: 10,
    }),
    1976
  );
  const input = buildModelInput(model('seedance-2-5'), 'p', {
    mode: 'image-to-video',
    aspectRatio: '16:9',
    resolution: '720p',
    duration: 5,
    imageUrl: 'https://x.test/a.png',
  });
  assert.equal(input.aspect_ratio, 'adaptive');
  assert.equal(input.first_frame_image, 'https://x.test/a.png');
});

test('a run costs eight times its SeeAPI credits on every model', () => {
  assert.equal(CREDIT_MULTIPLIER, 8);
  for (const model of GENERATION_MODELS)
    for (const [resolution, rate] of Object.entries(model.credits)) {
      const duration = model.durations[0];
      const upstream = model.billing === 'second' ? rate * duration : rate;
      const charged = generationCredits(model, { resolution, duration });
      assert.ok(charged >= upstream * 8 - 1e-6, `${model.id} ${resolution}`);
      assert.ok(charged < upstream * 8 + 1, `${model.id} ${resolution}`);
    }
});

test('three billing types with three prices each stay well above the upstream cost', () => {
  // SeeAPI Basic, monthly: $29 for 5,500 credits.
  const upstream = 2900 / 5500 / CREDIT_MULTIPLIER;
  const products = Object.values(pricingCatalog).filter((p) => p.credits);
  const count = (interval?: string) =>
    new Set(
      products
        .filter((p) => p.plan?.interval === interval)
        .map((p) => p.priceInCents)
    ).size;
  assert.deepEqual([count(), count('month'), count('year')], [3, 3, 3]);
  for (const product of products)
    assert.ok(
      product.priceInCents / product.credits >= 7 * upstream,
      product.productId
    );
  // A year is 40% cheaper than twelve months and gives the same credits.
  for (const id of ['starter', 'pro', 'studio']) {
    const month = pricingCatalog[`${id}_monthly`];
    const year = pricingCatalog[`${id}_yearly`];
    assert.equal(year.priceInCents * 10, month.priceInCents * 12 * 6, id);
    assert.equal(year.credits, month.credits * 12, id);
  }
});

test('a plan only promises a clip its own credits can pay for', () => {
  const promise = (id: string) => {
    const clip = longestClip(pricingCatalog[id].credits, '1080p')!;
    const cost = generationCredits(clip.model, {
      resolution: '1080p',
      duration: clip.seconds,
    });
    assert.ok(cost <= pricingCatalog[id].credits, id);
    return [clip.model.id, clip.seconds];
  };
  assert.deepEqual(promise('starter_monthly'), ['veo-3-1-lite', 8]);
  assert.deepEqual(promise('pro_monthly'), ['kling-4-5-preview', 15]);
  assert.deepEqual(promise('studio_monthly'), ['kling-4-5-preview', 30]);
  for (const product of Object.values(pricingCatalog))
    if (product.credits) promise(product.productId);
  assert.equal(longestClip(10, '1080p'), undefined);
});

const still = {
  mode: 'text-to-image',
  model: 'nano-banana-3',
  prompt: 'A clay vase',
  aspectRatio: '4:5',
  resolution: '1K',
};

test('several images are charged one by one and refund only themselves', async () => {
  let sent = 0;
  respond = () =>
    ++sent === 2 ? new Response('{}', { status: 402 }) : accepted();
  const views = await startGenerations(userId, { ...still, count: 3 });
  assert.equal(views.length, 3);
  assert.equal(new Set(calls.map((call) => call.key)).size, 3);
  assert.equal(views.filter((view) => view.status === 'failed').length, 1);
  assert.equal(await getBalance(userId), 800 - 2 * 86);
});

test('a batch the balance cannot cover starts nothing', async () => {
  await assert.rejects(
    startGenerations(userId, { ...still, resolution: '4K', count: 4 }).then(
      () => startGenerations(userId, still)
    ),
    /Insufficient credits/
  );
  assert.equal(await getBalance(userId), 28);
  await grant({ userId, credits: 143 });
  calls = [];
  await assert.rejects(
    startGenerations(userId, { ...still, count: 2 }),
    /Insufficient credits/
  );
  assert.equal(calls.length, 0);
  assert.equal(await getBalance(userId), 171);
});

test('result counts are limited, and video always makes one', async () => {
  for (const count of [0, 5, 1.5, '2', -1])
    await assert.rejects(startGenerations(userId, { ...still, count }));
  await assert.rejects(startGenerations(userId, { ...veo, count: 2 }));
  assert.equal(await getBalance(userId), 800);
});

test('concurrent batches never overdraw', async () => {
  await Promise.allSettled(
    [1, 2, 3].map(() => startGenerations(userId, { ...still, count: 4 }))
  );
  const balance = await getBalance(userId);
  assert.ok(balance >= 0);
  assert.equal(balance, 800 - calls.length * 86);
});

test('a sound reference must be a stored file and is sent with the picture', async () => {
  const talk = {
    ...veo,
    mode: 'reference-to-video',
    model: 'seedance-2-5-flash',
    resolution: '480p',
    duration: 5,
  };
  await assert.rejects(startGeneration(userId, talk), /Add a sound file/);
  await saveConfigs({
    r2_access_key: 'k',
    r2_secret_key: 's',
    r2_bucket_name: 'b',
    r2_endpoint: 'https://r2.example',
    r2_domain: 'https://files.example',
  });
  const { getStorage } = await import('../src/modules/storage/service');
  const stored = (await getStorage())!.getPublicUrl({
    key: `${'a'.repeat(32)}.mp3`,
  })!;
  for (const audioUrl of [
    'https://evil.example/a.mp3',
    stored.replace('.mp3', '.png'),
    `${stored}?x=1`,
  ])
    await assert.rejects(startGeneration(userId, { ...talk, audioUrl }));
  assert.equal(calls.length, 0);

  await grant({ userId, credits: 800 });
  const imageUrl = stored.replace('.mp3', '.jpg');
  const view = await startGeneration(userId, {
    ...talk,
    audioUrl: stored,
    imageUrl,
    audio: false,
  });
  assert.equal(view.credits, 988);
  const { endpoint, input } = JSON.parse(calls[0].body!);
  assert.equal(endpoint, 'reference-to-video');
  assert.deepEqual(input.reference_audio, [stored]);
  assert.deepEqual(input.reference_images, [imageUrl]);
  assert.equal(input.generate_audio, true);
});

test('model quirks: endpoint names and endpoints without a ratio', async () => {
  const model = (id: string) => GENERATION_MODELS.find((x) => x.id === id)!;
  assert.equal(
    modelEndpoint(model('nano-banana-3'), 'image-to-image'),
    'image-edit'
  );
  assert.equal(
    modelEndpoint(model('nano-banana-2'), 'image-to-image'),
    'image-to-image'
  );
  const input = buildModelInput(model('kling-4-5-preview'), 'p', {
    mode: 'image-to-video',
    aspectRatio: '16:9',
    resolution: '480p',
    duration: 5,
    imageUrl: 'https://x.test/a.png',
  });
  assert.equal('aspect_ratio' in input, false);
});

test('sound files are recognised by content, not by name', () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  assert.equal(audioExtension(bytes('RIFF0000WAVEfmt ')), 'wav');
  assert.equal(audioExtension(bytes('ID3xxxx')), 'mp3');
  assert.equal(audioExtension(new Uint8Array([0xff, 0xfb, 0x90, 0])), 'mp3');
  assert.equal(audioExtension(bytes('<svg onload=1>')), null);
  assert.equal(audioExtension(new Uint8Array([0xff, 0xd8, 0xff])), null);
  assert.equal(audioExtension(new Uint8Array()), null);
});

test('a batch checks the normalized prompt once and cannot opt out of moderation', async () => {
  await startGenerations(userId, {
    ...still,
    prompt: `  ${still.prompt}   `,
    count: 3,
    inputsChecked: true,
    moderation: 'passed',
  });
  assert.equal(reviews.length, 1);
  const [review] = reviews;
  assert.equal(review.method, 'POST');
  assert.equal(review.url, 'https://api.seeapi.com/v1/inferences');
  assert.ok(review.key);
  assert.deepEqual(JSON.parse(review.body!), {
    provider: 'seeapi',
    model: 'text-nsfw-filter',
    endpoint: 'text-moderation',
    input: {
      text: still.prompt,
      threshold: 0.3,
      categories: ['sexual_explicit', 'sexual_suggestive', 'sexual_minors'],
    },
  });
  assert.equal(calls.length, 3);
  assert.ok(calls.every((call) => call.key !== review.key));
});

test('blocked, incomplete and unavailable prompt checks never create a task or charge', async () => {
  for (const [reply, reason] of [
    [(call: Call) => inference(call, { flagged: true }), 'prompt'],
    [
      (call: Call) => inference(call, { flagged: false, categories: {} }),
      'unavailable',
    ],
    [(call: Call) => inference(call, undefined, 'failed'), 'unavailable'],
    [
      () => new Response('provider diagnostics', { status: 401 }),
      'unavailable',
    ],
    [() => Response.json({ status: 'succeeded', result: null }), 'unavailable'],
    [
      () => {
        throw new Error('timeout');
      },
      'unavailable',
    ],
  ] as const) {
    assess = reply;
    await assert.rejects(
      startGeneration(userId, { ...veo, inputsChecked: true }),
      (e) => e instanceof InputReviewError && e.reason === reason
    );
  }
  assert.equal(calls.length, 0);
  assert.equal(await getBalance(userId), 800);
  assert.equal(
    (await db().select().from(aiTask).where(eq(aiTask.userId, userId))).length,
    0
  );
});

test('reference images are checked before charging, including optional sound references', async () => {
  await saveConfigs({
    r2_access_key: 'k',
    r2_secret_key: 's',
    r2_bucket_name: 'b',
    r2_endpoint: 'https://r2.example',
    r2_domain: 'https://files.example',
  });
  const { getStorage } = await import('../src/modules/storage/service');
  const file = (await getStorage())!.getPublicUrl({
    key: `${'a'.repeat(32)}.webp`,
  })!;
  await grant({ userId, credits: 800 });
  assess = (call) =>
    JSON.parse(call.body!).endpoint === 'image-moderation'
      ? inference(call, { flagged: true })
      : inference(call);
  for (const body of [
    { ...veo, mode: 'image-to-video', imageUrl: file },
    { ...still, mode: 'image-to-image', imageUrl: file },
    {
      ...veo,
      model: 'seedance-2-5-flash',
      mode: 'reference-to-video',
      resolution: '480p',
      duration: 5,
      audioUrl: file.replace('.webp', '.mp3'),
      imageUrl: file,
    },
  ]) {
    await assert.rejects(
      startGeneration(userId, body),
      (e) => e instanceof InputReviewError && e.reason === 'image'
    );
    const check = JSON.parse(reviews.at(-1)!.body!);
    assert.equal(check.model, 'nsfw-filter');
    assert.equal(check.input.image_url, file);
    assert.equal(check.input.strict_special_care, true);
  }
  assert.equal(reviews.length, 6);
  assert.equal(calls.length, 0);
  assert.equal(await getBalance(userId), 1600);
});

test('a queued prompt completes via the inference endpoint before the first submission', async () => {
  assess = (call) =>
    call.method === 'POST'
      ? inference(call, undefined, 'queued')
      : inference(reviews[0]);
  const view = await startGeneration(userId, veo);
  assert.equal(view.status, 'processing');
  assert.equal(reviews.length, 2);
  assert.equal(reviews[1].method, 'GET');
  assert.equal(reviews[1].url, 'https://api.seeapi.com/v1/inferences/check_1');
  assert.equal(calls.length, 1);
});

test('pending images stay private and non-reusable until the matching check passes', async (t) => {
  const { id } = await startGeneration(userId, still);
  const url = 'https://assets.example/still.png?signature=test';
  respond = () => generation('succeeded', [{ type: 'image', url }]);
  assess = (call) => inference(call, undefined, 'processing');
  const original = await reload(id);
  await Promise.all([1, 2, 3].map(() => refreshGeneration(original)));
  assert.equal(reviews.length, 2);
  const submit = reviews[1];
  assert.equal(JSON.parse(submit.body!).model, 'nsfw-filter-2');
  assert.equal(JSON.parse(submit.body!).input.image_url, url);
  assert.equal(JSON.parse(submit.body!).input.strict_special_care, true);
  const pending = await reload(id);
  const view = toView(pending);
  assert.equal(view.status, 'processing');
  assert.equal(view.safety, 'checking');
  assert.deepEqual(view.urls, []);
  assert.doesNotMatch(JSON.stringify(view), /assets\.example|check_1/);
  await assert.rejects(
    startGeneration(userId, {
      ...veo,
      mode: 'image-to-video',
      sourceTaskId: id,
    }),
    /no longer available/
  );
  await refreshGeneration(pending);
  assert.equal(reviews.length, 2, 'honor retry delay');
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 4000);
  assess = () => inference(submit);
  const passed = await refreshGeneration(pending);
  assert.equal(reviews[2].url, 'https://api.seeapi.com/v1/inferences/check_1');
  assert.equal(reviews[2].method, 'GET');
  assert.equal(calls.filter((c) => c.method === 'GET').length, 3);
  assert.equal(passed.status, 'success');
  assert.deepEqual(passed.urls, [url]);
  assert.equal(await getBalance(userId), 714);
});

test('a video policy block is terminal and concurrent checks return credits only once', async (t) => {
  const { id } = await startGeneration(userId, veo);
  const url = 'https://assets.example/clip.mp4';
  respond = () => generation('succeeded', [{ type: 'video', url }]);
  assess = (call) => inference(call, undefined, 'processing');
  const checking = await refreshGeneration(await reload(id));
  assert.equal(checking.safety, 'checking');
  assert.deepEqual(checking.urls, []);
  const submit = reviews[1];
  assert.deepEqual(JSON.parse(submit.body!), {
    provider: 'seeapi',
    model: 'video-nsfw-filter',
    endpoint: 'video-moderation',
    input: {
      video_url: url,
      num_frames: 32,
      strict_special_care: true,
      threshold_offset: 0,
      return_frames: 'none',
    },
  });
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 4000);
  assess = () =>
    inference(submit, {
      flagged: true,
      output: null,
      reason: 'content_policy_blocked',
    });
  const pending = await reload(id);
  await Promise.all([1, 2, 3].map(() => refreshGeneration(pending)));
  const final = await reload(id);
  assert.equal(final.status, 'failed');
  assert.equal(toView(final).safety, 'blocked');
  assert.deepEqual(toView(final).urls, []);
  assert.doesNotMatch(final.taskResult!, /assets\.example|check_1/);
  assert.equal(await getBalance(userId), 800);
  assess = () => inference(submit);
  assert.deepEqual((await refreshGeneration(pending)).urls, []);
  assert.equal(await getBalance(userId), 800);
});

test('an incomplete or inconsistent video report cannot release the file', async () => {
  respond = (call) =>
    call.method === 'POST'
      ? accepted()
      : generation('succeeded', [
          { type: 'video', url: 'https://assets.example/out.mp4' },
        ]);
  for (const output of [
    null,
    { ...cleanVideo.output, sampling_complete: false },
    { ...cleanVideo.output, checked_frames: 0, frames: [] },
    { ...cleanVideo.output, checked_frames: 12 },
    { ...cleanVideo.output, flagged_frame_count: 1 },
    {
      ...cleanVideo.output,
      checked_frames: 1,
      frames: [{ nsfw_detected: true, nsfw: [] }],
    },
  ]) {
    assess = (call) => inference(call);
    const { id } = await startGeneration(userId, veo);
    assess = (call) => inference(call, { flagged: false, output });
    const result = await refreshGeneration(await reload(id));
    assert.equal(result.status, 'failed');
    assert.deepEqual(result.urls, []);
    assert.equal(await getBalance(userId), 800);
  }
});

test('all files in a task must pass and an unsafe file refunds just its own task', async () => {
  const [first, second] = await startGenerations(userId, {
    ...still,
    count: 2,
  });
  const url = 'https://assets.example/one.png';
  const other = 'https://assets.example/two.png';
  respond = () =>
    generation('succeeded', [
      { type: 'image', url },
      { type: 'image', url: other },
    ]);
  assess = (call) =>
    JSON.parse(call.body!).input.image_url === other
      ? inference(call, {
          flagged: false,
          categories: { nsfw: [], special_care: ['label'] },
        })
      : inference(call);
  const result = await refreshGeneration(await reload(first.id));
  assert.equal(result.safety, 'blocked');
  assert.deepEqual(result.urls, []);
  assert.notEqual(reviews[1].key, reviews[2].key);
  assess = (call) => inference(call);
  const approved = await refreshGeneration(await reload(second.id));
  assert.deepEqual(approved.urls, [url, other]);
  assert.equal(await getBalance(userId), 714);
});

test('a lost check response retries the same file and key, then fails closed on timeout', async (t) => {
  const { id } = await startGeneration(userId, still);
  const url = 'https://assets.example/out.png';
  respond = () => generation('succeeded', [{ type: 'image', url }]);
  assess = () => new Response('timeout', { status: 503 });
  const first = await refreshGeneration(await reload(id));
  assert.equal(first.safety, 'checking');
  assert.deepEqual(first.urls, []);
  let now = Date.now() + 6000;
  t.mock.method(Date, 'now', () => now);
  await refreshGeneration(await reload(id));
  assert.ok(reviews[1].key);
  assert.deepEqual(reviews[1], reviews[2]);
  now += 16 * 60_000;
  const last = await refreshGeneration(await reload(id));
  assert.equal(last.status, 'failed');
  assert.equal(last.safety, 'unavailable');
  assert.deepEqual(last.urls, []);
  assert.equal(await getBalance(userId), 800);
});

test('only an approved terminal result exposes URLs and a mismatched inference cannot pass', async (t) => {
  const { id } = await startGeneration(userId, still);
  const task = await reload(id);
  const url = 'https://assets.example/result.png';
  assert.deepEqual(
    toView({
      ...task,
      status: 'success',
      taskResult: JSON.stringify({ urls: [url] }),
    }).urls,
    []
  );
  assert.deepEqual(
    toView({
      ...task,
      taskResult: JSON.stringify({ moderation: 'passed', urls: [url] }),
    }).urls,
    []
  );
  respond = () => generation('succeeded', [{ type: 'image', url }]);
  assess = (call) => inference(call, undefined, 'processing');
  await refreshGeneration(task);
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 3000);
  assess = () => inference(reviews[1], cleanImage, 'succeeded', 'different_id');
  const view = await refreshGeneration(await reload(id));
  assert.equal(view.safety, 'unavailable');
  assert.deepEqual(view.urls, []);
  assert.equal(await getBalance(userId), 800);
});
