#!/usr/bin/env node
// Creates (or resets the password of) an admin account. There is NO public setup page:
// admins can only be created by someone with Cloudflare/Wrangler access to the database.
//
//   npm run admin:create -- --email you@example.com --name "Your Name" --local
//   npm run admin:create -- --email you@example.com --name "Your Name" --remote
//
// The password is asked for interactively (hidden), or read from the ADMIN_PASSWORD
// environment variable for automation. It is hashed locally with PBKDF2-SHA256 and
// only the hash is sent to the database.
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import readline from 'node:readline';

const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const target = args.includes('--remote') ? '--remote' : args.includes('--local') ? '--local' : null;
const email = (arg('email') || '').trim().toLowerCase();
const name = (arg('name') || '').trim();
const config = arg('config');

if (!target || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:create -- --email you@example.com --name "Your Name" (--local | --remote)');
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(question)) rl.output.write(s); };
    rl.question(question, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
  });
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  password = await askHidden('New admin password (min 12 characters): ');
  const again = await askHidden('Repeat password: ');
  if (password !== again) { console.error('Passwords do not match.'); process.exit(1); }
}
if (!password || password.length < 12) { console.error('Password must be at least 12 characters.'); process.exit(1); }

// 25,000 keeps login under the Workers FREE plan's 10 ms CPU limit. Max allowed by Workers: 100,000.
const ITER = Number(arg('iterations') || 25000);
if (!Number.isInteger(ITER) || ITER < 10000 || ITER > 100000) { console.error('--iterations must be between 10000 and 100000'); process.exit(1); }
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, ITER, 32, 'sha256');
const stored = `pbkdf2_sha256$${ITER}$${salt.toString('base64')}$${hash.toString('base64')}`;
const q = (s) => `'${s.replace(/'/g, "''")}'`;
const sql = `INSERT INTO admins (email, name, password_hash) VALUES (${q(email)}, ${q(name)}, ${q(stored)})
ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, name = CASE WHEN excluded.name != '' THEN excluded.name ELSE admins.name END;
DELETE FROM sessions WHERE admin_id = (SELECT id FROM admins WHERE email = ${q(email)});\n`;

const dir = mkdtempSync(join(tmpdir(), 'sw-admin-'));
const file = join(dir, 'admin.sql');
writeFileSync(file, sql, { mode: 0o600 });
try {
  const cmd = ['wrangler', 'd1', 'execute', 'scientific_world', target, `--file=${file}`, '-y'];
  if (config) cmd.push('--config', config);
  const r = spawnSync('npx', cmd, { stdio: 'inherit' });
  if (r.status !== 0) { console.error('Failed to write admin to the database.'); process.exit(r.status ?? 1); }
  console.log(`\nAdmin ${email} is ready. Sign in at /admin/login`);
} finally {
  unlinkSync(file);
}
