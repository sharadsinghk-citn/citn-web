import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OpenWaSetupClient, normalizeOpenWaUrl, runCitnWebSetup, upsertEnv } from './citn-web-setup.mjs';

function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function checkout() {
  const root = mkdtempSync(join(tmpdir(), 'openwa-citn-web-'));
  mkdirSync(join(root, 'backend'));
  writeFileSync(
    join(root, 'backend', '.env.example'),
    'DB_SERVER=127.0.0.1\nJWT_SECRET=keep-me\nOPENWA_ENABLED=false\nOPENWA_API_KEY=old\n',
  );
  return root;
}

test('dotenv update preserves unrelated settings and collapses duplicate OpenWA keys', () => {
  const result = upsertEnv(
    '# keep\nDB_SERVER=sql\nOPENWA_API_KEY=old\nOPENWA_API_KEY=older\nOPENWA_SESSION_ID=old-id\n',
    { OPENWA_API_KEY: 'new-key', OPENWA_SESSION_ID: 'new-id', OPENWA_ENABLED: 'true' },
  );
  assert.match(result, /# keep\nDB_SERVER=sql\n/);
  assert.equal(result.match(/OPENWA_API_KEY=/g)?.length, 1);
  assert.match(result, /OPENWA_API_KEY=new-key/);
  assert.match(result, /OPENWA_SESSION_ID=new-id/);
  assert.match(result, /OPENWA_ENABLED=true/);
  assert.doesNotMatch(result, /old-id|older/);
});

test('URL normalization accepts a proxy path but rejects credentials and query strings', () => {
  assert.equal(normalizeOpenWaUrl('http://openwa-api:2785/api/'), 'http://openwa-api:2785');
  assert.equal(normalizeOpenWaUrl('https://gateway.example/openwa/api'), 'https://gateway.example/openwa');
  assert.throws(() => normalizeOpenWaUrl('https://user:pass@example.com'));
  assert.throws(() => normalizeOpenWaUrl('https://example.com/?x=1'));
});

test('setup reuses/creates one session, scopes the key, and writes a private env file', async () => {
  const root = checkout();
  const calls = [];
  const fetchImpl = async (input, init = {}) => {
    const url = String(input);
    const path = url.replace('http://openwa-api:2785', '');
    calls.push({ path, init });
    if (path === '/api/sessions?name=citn-web') return response([]);
    if (path === '/api/sessions' && init.method === 'POST') {
      return response({ id: 'session-uuid', name: 'citn-web', status: 'created' }, 201);
    }
    if (path === '/api/auth/api-keys' && init.method === 'POST') {
      return response({ id: 'key-id', apiKey: 'owa_k1_new' }, 201);
    }
    throw new Error(`unexpected ${path}`);
  };
  try {
    const result = await runCitnWebSetup({
      citnWebDir: root,
      baseUrl: 'http://openwa-api:2785/api',
      adminKey: 'bootstrap-key',
      fetchImpl,
    });
    assert.equal(result.session.id, 'session-uuid');
    assert.equal(calls.length, 3);
    const keyRequest = JSON.parse(calls[2].init.body);
    assert.deepEqual(keyRequest.allowedSessions, ['session-uuid']);
    assert.equal(keyRequest.role, 'operator');
    const env = readFileSync(result.path, 'utf8');
    assert.match(env, /DB_SERVER=127\.0\.0\.1/);
    assert.match(env, /JWT_SECRET=keep-me/);
    assert.match(env, /OPENWA_ENABLED=true/);
    assert.match(env, /OPENWA_BASE_URL=http:\/\/openwa-api:2785\n/);
    assert.match(env, /OPENWA_API_KEY=owa_k1_new/);
    assert.match(env, /OPENWA_SESSION_ID=session-uuid/);
    assert.equal(statSync(result.path).mode & 0o777, 0o600);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('an existing citn-web session is reused instead of duplicated', async () => {
  const root = checkout();
  let sessionCreates = 0;
  const client = new OpenWaSetupClient({
    baseUrl: 'http://openwa-api:2785',
    adminKey: 'bootstrap-key',
    fetchImpl: async input => {
      const path = String(input).replace('http://openwa-api:2785', '');
      if (path === '/api/sessions?name=citn-web') {
        return response([{ id: 'existing-id', name: 'citn-web', status: 'ready' }]);
      }
      if (path === '/api/sessions') sessionCreates += 1;
      if (path === '/api/auth/api-keys') return response({ apiKey: 'owa_k1_existing' }, 201);
      throw new Error(`unexpected ${path}`);
    },
  });
  try {
    const result = await runCitnWebSetup({ citnWebDir: root, client });
    assert.equal(result.session.id, 'existing-id');
    assert.equal(sessionCreates, 0);
    assert.match(readFileSync(result.path, 'utf8'), /OPENWA_SESSION_ID=existing-id/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
