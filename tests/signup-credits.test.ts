import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { eq } from 'drizzle-orm';

// Isolated SQLite database; no application modules load before the env is set.
const directory = await mkdtemp(join(tmpdir(), 'shipany-signup-credits-'));
Object.assign(process.env, {
  DATABASE_PROVIDER: 'sqlite',
  DATABASE_URL: `file:${directory}/test.db`,
  AUTH_SECRET: 'isolated-signup-test-secret-not-a-real-credential',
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
const { credit, user } = await import('../src/config/db/schema');
const { getBalance, grantForNewUser, mailboxKey, networkKey } =
  await import('../src/modules/credits/service');
const { saveConfigs } = await import('../src/modules/config/service');
const { getAuth } = await import('../src/core/auth');
const { isDisposableEmail } =
  await import('../src/config/disposable-email-domains');
const { GENERATION_MODELS, generationCredits, imagesCovered } =
  await import('../src/config/generation-models');

after(async () => {
  await rm(directory, { recursive: true, force: true });
});

const configs = {
  initial_credits_enabled: 'true',
  initial_credits_amount: '200',
  initial_credits_valid_days: '7',
};

let created = 0;
async function newUser(email: string) {
  const id = `user-${++created}`;
  await db().insert(user).values({ id, name: id, email });
  return id;
}
async function signUp(email: string, ip: string, settings: any = configs) {
  const userId = await newUser(email);
  await grantForNewUser({ userId, userEmail: email, ip, configs: settings });
  return getBalance(userId);
}

test('nothing is granted while the switch is off', async () => {
  const off = { ...configs, initial_credits_enabled: 'false' };
  assert.equal(await signUp('off@example.test', '198.51.100.1', off), 0);
});

test('one network gets two gifts a day, another network its own', async () => {
  assert.equal(await signUp('a@example.test', '198.51.100.2'), 200);
  assert.equal(await signUp('b@example.test', '198.51.100.2'), 200);
  assert.equal(await signUp('c@example.test', '198.51.100.2'), 0);
  assert.equal(await signUp('d@example.test', '198.51.100.3'), 200);
});

test('parallel signups from one network stay within the limit', async () => {
  const balances = await Promise.all(
    Array.from({ length: 8 }, (_, i) =>
      signUp(`parallel${i}@example.test`, '198.51.100.4')
    )
  );
  assert.equal(balances.filter((balance) => balance === 200).length, 2);
  assert.equal(balances.filter((balance) => balance === 0).length, 6);
});

test('an alias of the same mailbox gets no second gift', async () => {
  assert.equal(await signUp('jane.doe@gmail.com', '198.51.100.5'), 200);
  assert.equal(await signUp('janedoe+2@googlemail.com', '198.51.100.6'), 0);
  assert.equal(mailboxKey('A.b+x@example.test'), 'a.b@example.test');
});

test('an IPv6 /64 is one network', () => {
  assert.equal(
    networkKey('2001:db8:0:1::5'),
    networkKey('2001:DB8::1:9:8:7:6')
  );
  assert.notEqual(networkKey('2001:db8:0:1::5'), networkKey('2001:db8:0:2::5'));
  assert.equal(networkKey('::ffff:192.0.2.1'), '192.0.2.1');
});

test('temporary mailboxes are recognized, regular ones are not', () => {
  for (const email of ['x@mailinator.com', 'x@Sub.YOPMAIL.com'])
    assert.equal(isDisposableEmail(email), true, email);
  for (const email of ['x@gmail.com', 'x@notmailinator.com', 'x@icloud.com'])
    assert.equal(isDisposableEmail(email), false, email);
});

test('sign-up: refuses a temporary mailbox only while gifts are on', async () => {
  const signUpEmail = async (email: string) => {
    const auth = getAuth();
    return auth.handler(
      new Request('http://localhost:3000/api/auth/sign-up/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          'cf-connecting-ip': '198.51.100.7',
        },
        body: JSON.stringify({ name: 'T', email, password: 'test-pass-123' }),
      })
    );
  };
  const find = (email: string) =>
    db().select().from(user).where(eq(user.email, email));

  assert.equal((await signUpEmail('early@mailinator.com')).status, 200);

  await saveConfigs(configs);
  const refused = await signUpEmail('late@mailinator.com');
  assert.equal(refused.status, 400);
  assert.match((await refused.json()).message, /Temporary email/);
  assert.equal((await find('late@mailinator.com')).length, 0);

  // The real sign-up passes the visitor's address on to the gift limit.
  for (const [email, balance] of [
    ['one@example.test', 200],
    ['two@example.test', 200],
    ['three@example.test', 0],
  ] as const) {
    assert.equal((await signUpEmail(email)).status, 200);
    const [row] = await find(email);
    assert.equal(await getBalance(row.id), balance, email);
  }
  const rows = await db().select().from(credit);
  assert.ok(rows.every((row: any) => !row.transactionNo.includes('198.51')));
});

test('200 credits cover two images and no video', () => {
  assert.equal(imagesCovered(200), 2);
  for (const model of GENERATION_MODELS.filter((x) => x.mediaType === 'video'))
    for (const resolution of Object.keys(model.credits))
      for (const duration of model.durations)
        assert.ok(generationCredits(model, { resolution, duration }) > 200);
});
