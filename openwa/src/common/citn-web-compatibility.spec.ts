import type { Request } from 'express';
import { canonicalizeCitnWebLegacyRequest, rewriteCitnWebLegacyRequest } from './citn-web-compatibility';

function request(method: string, url: string, headers: Record<string, string> = {}): Request {
  return { method, url, headers } as Request;
}

describe('citn-web legacy HTTP compatibility', () => {
  it('rewrites credential-bearing legacy probes and preserves the query string', () => {
    const req = request('GET', '/health?probe=citn', { 'x-api-key': 'secret' });
    rewriteCitnWebLegacyRequest(req);
    expect(req.url).toBe('/api/citn-web/health?probe=citn');
  });

  it.each([
    ['/getConnectionState', '/api/citn-web/connection-state'],
    ['/api/getConnectionState', '/api/citn-web/connection-state'],
    ['/sendText', '/api/citn-web/send-text'],
    ['/api/sendText', '/api/citn-web/send-text'],
    ['/api/messages/sendText', '/api/citn-web/send-text'],
  ])('maps %s to the authenticated compatibility route', (from, to) => {
    const req = request('POST', from, { authorization: 'Bearer secret' });
    rewriteCitnWebLegacyRequest(req);
    expect(req.url).toBe(to);
  });

  it('does not change unauthenticated dashboard/health traffic or current API routes', () => {
    for (const url of ['/health', '/getConnectionState', '/sendText', '/api/messages/sendText']) {
      const req = request(url === '/health' ? 'GET' : 'POST', url);
      rewriteCitnWebLegacyRequest(req);
      expect(req.url).toBe(url);
    }
    const current = request('GET', '/api/health', { 'x-api-key': 'secret' });
    rewriteCitnWebLegacyRequest(current);
    expect(current.url).toBe('/api/health');
  });

  it('maps the legacy idempotency header without overwriting a canonical one', () => {
    const req = request('POST', '/api/messages/sendText', {
      'x-api-key': 'secret',
      'x-idempotency-key': 'legacy-key',
    });
    rewriteCitnWebLegacyRequest(req);
    expect(req.headers['idempotency-key']).toBe('legacy-key');

    const both = request('POST', '/sendText', {
      'x-api-key': 'secret',
      'x-idempotency-key': 'legacy-key',
      'idempotency-key': 'canonical-key',
    });
    rewriteCitnWebLegacyRequest(both);
    expect(both.headers['idempotency-key']).toBe('canonical-key');

    const empty = request('POST', '/sendText', {
      'x-api-key': 'secret',
      'x-idempotency-key': '',
    });
    rewriteCitnWebLegacyRequest(empty);
    expect(empty.headers['idempotency-key']).toBeUndefined();
  });

  it('canonicalizes top-level and nested Easy API fields before the normal guard and DTO', () => {
    const req = request('POST', '/api/messages/sendText', { 'x-api-key': 'secret' });
    rewriteCitnWebLegacyRequest(req);
    req.body = {
      to: '628123456789@c.us',
      content: 'hello',
      args: { to: '628123456789@c.us', content: 'hello' },
      linkPreview: false,
    };
    canonicalizeCitnWebLegacyRequest(req);
    expect(req.body).toEqual({
      chatId: '628123456789@c.us',
      text: 'hello',
      linkPreview: false,
    });
  });

  it('uses args as a fallback and refuses ambiguous conflicting values', () => {
    const req = request('POST', '/sendText', { 'x-api-key': 'secret' });
    rewriteCitnWebLegacyRequest(req);
    req.body = { args: { to: '628123456789@c.us', content: 'hello' } };
    canonicalizeCitnWebLegacyRequest(req);
    expect(req.body).toEqual({ chatId: '628123456789@c.us', text: 'hello' });

    const conflict = request('POST', '/sendText', { 'x-api-key': 'secret' });
    rewriteCitnWebLegacyRequest(conflict);
    conflict.body = { to: 'one@c.us', content: 'hello', args: { to: 'two@c.us' } };
    expect(() => canonicalizeCitnWebLegacyRequest(conflict)).toThrow('Conflicting legacy');
  });

  it('leaves non-legacy and incomplete bodies for the ordinary validation path', () => {
    const current = request('POST', '/api/sessions/s/messages/send-text');
    current.body = { to: 'not-a-legacy-request@c.us', content: 'hello' };
    canonicalizeCitnWebLegacyRequest(current);
    expect(current.body).toEqual({ to: 'not-a-legacy-request@c.us', content: 'hello' });

    const incomplete = request('POST', '/sendText', { 'x-api-key': 'secret' });
    rewriteCitnWebLegacyRequest(incomplete);
    incomplete.body = { to: '628123456789@c.us' };
    canonicalizeCitnWebLegacyRequest(incomplete);
    expect(incomplete.body).toEqual({ to: '628123456789@c.us' });
  });
});
