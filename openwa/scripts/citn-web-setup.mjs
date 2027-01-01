#!/usr/bin/env node
/**
 * Provision the OpenWA side of a small citn-web deployment without printing the new secret.
 *
 * This script deliberately does not clone, modify, or start citn-web. It only reads an existing
 * checkout's backend/.env and updates the OpenWA keys, preserving every unrelated setting. QR
 * pairing remains a dashboard action because WhatsApp must be scanned by the account owner.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CITN_WEB_ENV_KEYS = [
  'OPENWA_ENABLED',
  'OPENWA_BASE_URL',
  'OPENWA_API_KEY',
  'OPENWA_SESSION_ID',
  'OPENWA_SESSION_NAME',
  'OPENWA_TIMEOUT_MS',
];

const DEFAULT_SESSION_NAME = 'citn-web';
const SESSION_NAME = /^[a-zA-Z0-9-]{3,50}$/;

function required(value, label) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed || /[\r\n]/.test(trimmed)) throw new Error(`${label} is required and must be one line`);
  return trimmed;
}

export function normalizeOpenWaUrl(value) {
  const input = required(value, 'OpenWA URL');
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new Error('OpenWA URL must be an absolute http(s) URL');
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('OpenWA URL must be a clean http(s) URL without credentials, query, or fragment');
  }
  const path = url.pathname.replace(/\/+$/, '').replace(/\/api$/, '');
  return `${url.origin}${path}`;
}

/** Update only the named dotenv keys, retaining comments and all unrelated citn-web settings. */
export function upsertEnv(content, values) {
  const pending = new Map(Object.entries(values).map(([key, value]) => [key, required(value, key)]));
  const seen = new Set();
  const output = [];
  for (const line of String(content ?? '').split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/.exec(line);
    if (match && pending.has(match[1])) {
      const key = match[1];
      // A duplicate dotenv key is ambiguous. Keep one deterministic value rather than leaving an
      // old secret or an old session ID later in the file.
      if (!seen.has(key)) output.push(`${key}=${pending.get(key)}`);
      seen.add(key);
      continue;
    }
    output.push(line);
  }
  // The split above leaves one final empty line for a normally terminated file. Avoid adding a
  // second blank line when appending missing keys.
  while (output.length > 0 && output.at(-1) === '') output.pop();
  for (const [key, value] of pending) {
    if (!seen.has(key)) output.push(`${key}=${value}`);
  }
  return `${output.join('\n')}\n`;
}

export function citnWebKeyName(sessionName) {
  return `citn-web-${required(sessionName, 'Session name')}`.slice(0, 100);
}

export function readAdminKey({ file, container, environment = process.env } = {}) {
  if (environment.OPENWA_ADMIN_KEY?.trim()) return required(environment.OPENWA_ADMIN_KEY, 'OPENWA_ADMIN_KEY');
  if (container) {
    return required(
      execFileSync('docker', ['exec', container, 'cat', '/app/data/.api-key'], { encoding: 'utf8' }),
      'Docker bootstrap API key',
    );
  }
  const path = file ?? resolve('data/.api-key');
  return required(readFileSync(path, 'utf8'), `Bootstrap API key in ${path}`);
}

export class OpenWaSetupClient {
  constructor({ baseUrl, adminKey, fetchImpl = globalThis.fetch }) {
    this.baseUrl = normalizeOpenWaUrl(baseUrl);
    this.adminKey = required(adminKey, 'Admin API key');
    this.fetch = fetchImpl;
  }

  async request(path, options = {}) {
    const response = await this.fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        'X-API-Key': this.adminKey,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
    const text = await response.text();
    let body = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = { message: text.slice(0, 500) };
      }
    }
    if (!response.ok) {
      const error = new Error(body?.message || body?.error || `OpenWA returned HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return body;
  }

  async findOrCreateSession(name) {
    required(name, 'Session name');
    if (!SESSION_NAME.test(name)) throw new Error('Session name must be 3-50 letters, numbers, or hyphens');
    const sessions = await this.request(`/api/sessions?name=${encodeURIComponent(name)}`);
    if (!Array.isArray(sessions)) throw new Error('OpenWA returned an invalid session list');
    const existing = sessions.find(session => session.name === name);
    if (existing) return existing;
    return this.request('/api/sessions', { method: 'POST', body: JSON.stringify({ name }) });
  }

  async createScopedKey(session) {
    const created = await this.request('/api/auth/api-keys', {
      method: 'POST',
      body: JSON.stringify({
        name: citnWebKeyName(session.name),
        role: 'operator',
        allowedSessions: [session.id],
      }),
    });
    return required(created?.apiKey, 'OpenWA created API key');
  }
}

export function writeCitnWebEnv(citnWebDir, values) {
  const backendDir = resolve(citnWebDir, 'backend');
  if (!existsSync(backendDir)) throw new Error(`citn-web backend directory not found: ${backendDir}`);
  const envPath = resolve(backendDir, '.env');
  const examplePath = resolve(backendDir, '.env.example');
  const original = existsSync(envPath)
    ? readFileSync(envPath, 'utf8')
    : existsSync(examplePath)
      ? readFileSync(examplePath, 'utf8')
      : '';
  const content = upsertEnv(original, values);
  mkdirSync(backendDir, { recursive: true });
  writeFileSync(envPath, content, { encoding: 'utf8', mode: 0o600 });
  chmodSync(envPath, 0o600);
  return { path: envPath, content };
}

export async function runCitnWebSetup(options) {
  const sessionName = options.sessionName ?? DEFAULT_SESSION_NAME;
  const client =
    options.client ??
    new OpenWaSetupClient({
      baseUrl: options.baseUrl ?? 'http://127.0.0.1:2785',
      adminKey: options.adminKey ?? readAdminKey(options),
      fetchImpl: options.fetchImpl,
    });
  const session = await client.findOrCreateSession(sessionName);
  const apiKey = await client.createScopedKey(session);
  const values = {
    OPENWA_ENABLED: 'true',
    OPENWA_BASE_URL: normalizeOpenWaUrl(options.baseUrl ?? client.baseUrl),
    OPENWA_API_KEY: apiKey,
    OPENWA_SESSION_ID: required(session.id, 'Session ID'),
    OPENWA_SESSION_NAME: required(session.name, 'Session name'),
    OPENWA_TIMEOUT_MS: '20000',
  };
  const written = writeCitnWebEnv(options.citnWebDir, values);
  return { session, ...written, values };
}

function usage() {
  return [
    'Usage: node scripts/citn-web-setup.mjs [options]',
    '',
    '  --citn-web-dir <path>        Existing citn-web checkout (default: ../citn-web)',
    '  --openwa-url <url>           URL reachable from citn-web backend',
    '  --admin-key-file <path>      OpenWA bootstrap key file (default: data/.api-key)',
    '  --admin-key-container <name> Read the key from a running OpenWA container',
    '  --session-name <name>        Session to reuse/create (default: citn-web)',
    '  --print-env                  Also print the new env, including the secret',
  ].join('\n');
}

async function main(argv) {
  const options = {
    citnWebDir: resolve('../citn-web'),
    baseUrl: 'http://127.0.0.1:2785',
    sessionName: DEFAULT_SESSION_NAME,
  };
  let printEnv = false;
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      console.log(usage());
      return;
    }
    if (arg === '--print-env') {
      printEnv = true;
      continue;
    }
    const value = argv[++index];
    if (!value) throw new Error(`Missing value for ${arg}`);
    if (arg === '--citn-web-dir') options.citnWebDir = resolve(value);
    else if (arg === '--openwa-url') options.baseUrl = value;
    else if (arg === '--admin-key-file') options.file = resolve(value);
    else if (arg === '--admin-key-container') options.container = value;
    else if (arg === '--session-name') options.sessionName = value;
    else throw new Error(`Unknown option: ${arg}`);
  }
  const result = await runCitnWebSetup(options);
  console.log(`OpenWA session ready for QR pairing: ${result.session.name} (${result.session.id})`);
  console.log(`citn-web backend env updated: ${result.path} (mode 0600)`);
  console.log(`OpenWA dashboard: ${normalizeOpenWaUrl(options.baseUrl)}`);
  console.log('Next: open Sessions > citn-web setup > QR login, then restart citn-web backend and npm run worker.');
  if (printEnv) console.log(`\n${result.content}`);
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main(process.argv.slice(2)).catch(error => {
    console.error(`citn-web setup failed: ${error.message}`);
    process.exitCode = 1;
  });
}
