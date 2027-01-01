import { test } from 'node:test';
import assert from 'node:assert/strict';
import { citnWebEnv, citnWebKeyName, normalizeCitnWebBaseUrl } from './citnWeb.ts';

test('citn-web env uses the API origin and both session identifiers', () => {
  assert.equal(
    citnWebEnv({
      baseUrl: 'http://openwa-api:2785/api/',
      sessionId: 'session-uuid',
      sessionName: 'citn-web',
      apiKey: 'owa_k1_secret',
    }),
    [
      'OPENWA_ENABLED=true',
      'OPENWA_BASE_URL=http://openwa-api:2785',
      'OPENWA_API_KEY=owa_k1_secret',
      'OPENWA_SESSION_ID=session-uuid',
      'OPENWA_SESSION_NAME=citn-web',
      'OPENWA_TIMEOUT_MS=20000',
    ].join('\n'),
  );
});

test('a reverse-proxy path is retained without a duplicate api suffix', () => {
  assert.equal(normalizeCitnWebBaseUrl('https://gateway.example/openwa/api/'), 'https://gateway.example/openwa');
});

test('unsafe URL and env values are refused before they can be written', () => {
  for (const value of [
    '',
    'not a url',
    'ftp://example.com',
    'https://user:pass@example.com',
    'https://example.com/?x=1',
  ]) {
    assert.throws(() => normalizeCitnWebBaseUrl(value));
  }
  assert.throws(() =>
    citnWebEnv({
      baseUrl: 'https://example.com',
      sessionId: 'id\nINJECTED=true',
      sessionName: 'citn-web',
      apiKey: 'key',
    }),
  );
});

test('the generated key name respects the gateway limit', () => {
  assert.equal(citnWebKeyName('citn-web'), 'citn-web-citn-web');
  assert.equal(citnWebKeyName('x'.repeat(200)).length, 100);
});
