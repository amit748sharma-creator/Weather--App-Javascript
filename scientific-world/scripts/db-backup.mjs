#!/usr/bin/env node
// Exports the whole D1 database (schema + data) to backups/<date>.sql
//   npm run db:export:remote     (production)
//   npm run db:export:local      (local development)
import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const target = process.argv.includes('--remote') ? '--remote' : '--local';
mkdirSync('backups', { recursive: true });
const file = `backups/scientific-world-${target.slice(2)}-${new Date().toISOString().replace(/[:.]/g, '-')}.sql`;
const r = spawnSync('npx', ['wrangler', 'd1', 'export', 'scientific_world', target, `--output=${file}`], { stdio: 'inherit' });
if (r.status === 0) console.log(`\nBackup written to ${file}\nKeep it somewhere safe (it contains admin password hashes).`);
process.exit(r.status ?? 1);
