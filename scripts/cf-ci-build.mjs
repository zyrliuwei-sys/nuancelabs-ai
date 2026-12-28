// The Cloudflare build for a fresh clone (Workers Builds runs it after each
// push). The repository has no wrangler.jsonc or .env.production, so take both
// from the committed wrangler.production.json. Keep that file the same as your
// wrangler.jsonc, and never put a secret in it: use `wrangler secret put`.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync } from 'node:fs';

const source = 'wrangler.production.json';
if (!existsSync('wrangler.jsonc')) copyFileSync(source, 'wrangler.jsonc');
const { vars } = JSON.parse(readFileSync(source, 'utf8'));

const { status } = spawnSync('pnpm', ['cf:build'], {
  stdio: 'inherit',
  env: { ...process.env, ...vars },
});
process.exit(status ?? 1);
