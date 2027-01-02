#!/usr/bin/env node
/**
 * Preflight check for the CITN OpenWA setup. Run before every start:
 *
 *   node scripts/preflight.mjs            (or: npm run preflight)
 *
 * Reads openwa/.env and reports, in plain words, anything that would make
 * OpenWA fail to boot: wrong Node version, missing build output, placeholder
 * secrets, unsafe settings, or a database host that cannot be reached.
 *
 * Exit code 0 = ready, 1 = fix the listed errors first.
 * Never prints passwords or API keys.
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import { config as loadDotenv } from 'dotenv';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

const errors = [];
const warnings = [];
const ok = [];

// ---- 1. Node version -------------------------------------------------------
const [major, minor] = process.versions.node.split('.').map(Number);
if (major === 22 && minor >= 19 || major > 22) {
  ok.push(`Node ${process.versions.node}`);
} else {
  errors.push(`Node.js ${process.versions.node} is too old. Install Node 22 LTS (22.19 or newer) and open a NEW terminal.`);
}

// ---- 2. Files -------------------------------------------------------------
if (!existsSync('.env')) {
  errors.push('openwa\\.env is missing. Copy .env.supabase.example to .env and fill it in (run-local does this for you).');
}
if (!existsSync('node_modules/.bin/nest')) {
  errors.push('Dependencies are not installed. Run: npm ci');
}
if (!existsSync('dist/main.js')) {
  errors.push('Server is not built. Run: npm run build');
}
if (!existsSync('dashboard/dist/index.html')) {
  warnings.push('Dashboard is not built, so the web UI will be disabled (the API still works). Run: npm run dashboard:build');
}

// ---- 3. Environment -------------------------------------------------------
if (existsSync('.env')) {
  loadDotenv({ path: ".env", override: false, quiet: true });
}
const env = process.env;
const PLACEHOLDER = /REPLACE_ME|CHANGE_ME|YOUR_|<.*>|example\.com/i;
const isPlaceholder = (v) => !v || PLACEHOLDER.test(v);

const dbType = (env.DATABASE_TYPE || 'sqlite').trim();
if (dbType !== 'postgres') {
  errors.push(`DATABASE_TYPE must be "postgres" for the Supabase setup (found "${dbType}").`);
} else {
  for (const key of ['DATABASE_HOST', 'DATABASE_NAME', 'DATABASE_USERNAME', 'DATABASE_PASSWORD']) {
    if (isPlaceholder(env[key])) errors.push(`${key} is empty or still a placeholder. Fill it from your Supabase dashboard.`);
  }
  const port = Number(env.DATABASE_PORT || 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) errors.push('DATABASE_PORT must be a number like 5432 or 6543.');

  const schema = (env.POSTGRES_SCHEMA || 'public').trim();
  if (!/^[a-z_][a-z0-9_]*$/.test(schema)) {
    errors.push(`POSTGRES_SCHEMA "${schema}" must be lower case letters, digits or underscores (for example: openwa).`);
  }
  if (schema === 'public') {
    warnings.push('POSTGRES_SCHEMA is "public". Use a dedicated schema (openwa) so OpenWA tables are not exposed through Supabase\'s public API.');
  }

  const remote = !/^(127\.0\.0\.1|localhost|::1)$/.test(env.DATABASE_HOST || '');
  if (remote && String(env.DATABASE_SSL || '').trim() !== 'true') {
    errors.push('DATABASE_SSL must be true for a remote database such as Supabase.');
  }
  if (String(env.DATABASE_SYNCHRONIZE || '').trim() === 'true') {
    errors.push('DATABASE_SYNCHRONIZE must be false with Postgres. Schema is managed by migrations.');
  }
  if (String(env.MAIN_DATABASE_TYPE || 'sqlite').trim() !== 'postgres') {
    errors.push('MAIN_DATABASE_TYPE must be "postgres" for the Supabase setup. Otherwise OpenWA needs local SQLite, which is not installed.');
  }
}

if ((env.ENGINE_TYPE || '').trim() !== 'baileys') {
  errors.push('ENGINE_TYPE must be "baileys" (no Chromium needed).');
}
if (String(env.NODE_ENV || '').trim() !== 'production') {
  warnings.push('NODE_ENV is not "production". Production hardening (secure cookies, strict checks) is off.');
}
if (env.BIND_HOST && env.BIND_HOST.trim() !== '127.0.0.1') {
  warnings.push(`BIND_HOST is "${env.BIND_HOST}". For this setup keep it 127.0.0.1 so OpenWA is reachable only through the local tunnel.`);
}

// ---- 4. Database reachability (TCP only, no credentials sent) --------------
async function tcpCheck(host, port, ms = 7000) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const done = (result) => { socket.destroy(); resolve(result); };
    socket.setTimeout(ms, () => done({ ok: false, reason: 'timed out' }));
    socket.once('connect', () => done({ ok: true }));
    socket.once('error', (err) => done({ ok: false, reason: err.code || err.message }));
  });
}

if (dbType === 'postgres' && !isPlaceholder(env.DATABASE_HOST)) {
  const host = env.DATABASE_HOST.trim();
  const port = Number(env.DATABASE_PORT || 5432);
  const result = await tcpCheck(host, port);
  if (result.ok) {
    ok.push(`Database host reachable: ${host}:${port}`);
  } else {
    errors.push(
      `Cannot reach ${host}:${port} (${result.reason}). Check internet, the host name, and that the port is 5432 (Session pooler) or 6543 (Transaction pooler).` +
        (/ENOTFOUND|EAI_AGAIN/.test(result.reason) ? ' The host name was not found: copy it again from Supabase "Connect".' : '')
    );
  }
}

// ---- Report ---------------------------------------------------------------
for (const line of ok) console.log(`  OK    ${line}`);
for (const line of warnings) console.log(`  WARN  ${line}`);
for (const line of errors) console.log(`  FAIL  ${line}`);

if (errors.length) {
  console.log(`\n${errors.length} problem(s) to fix before starting OpenWA.`);
  process.exit(1);
}
console.log('\nPreflight passed. OpenWA is ready to start.');
