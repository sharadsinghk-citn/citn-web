import '../test-helpers/register-hooks.ts';
import { test, before, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '../services/api';

let rtl: typeof import('@testing-library/react');
let CitnWebSetup: (typeof import('./CitnWebSetup.tsx'))['CitnWebSetup'];
let ToastProvider: (typeof import('../components/Toast.tsx'))['ToastProvider'];
let queryClient: QueryClient | undefined;
let createSessionBody: Record<string, unknown> | undefined;
let createKeyBody: Record<string, unknown> | undefined;
let qrSession: Session | null = null;
let createdSession: Session | null = null;

const session: Session = {
  id: 'session-uuid',
  name: 'citn-web',
  status: 'created',
  createdAt: '2027-01-01T00:00:00.000Z',
  updatedAt: '2027-01-01T00:00:00.000Z',
  engineLoaded: false,
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

before(async () => {
  const { installJsdomGlobals } = await import('../test-helpers/jsdom.ts');
  await installJsdomGlobals();
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    if (init?.method === 'POST' && path === '/api/sessions') {
      createSessionBody = JSON.parse(String(init.body));
      return Promise.resolve(json(session, 201));
    }
    if (init?.method === 'POST' && path === '/api/auth/api-keys') {
      createKeyBody = JSON.parse(String(init.body));
      return Promise.resolve(json({ ...session, id: 'key-id', apiKey: 'owa_k1_new' }, 201));
    }
    return Promise.resolve(json({ message: `unstubbed ${path}` }, 404));
  }) as typeof fetch;
  const { i18nReady } = await import('../i18n/index.ts');
  await i18nReady;
  rtl = await import('@testing-library/react');
  ({ ToastProvider } = await import('../components/Toast.tsx'));
  ({ CitnWebSetup } = await import('./CitnWebSetup.tsx'));
});

afterEach(() => {
  rtl.cleanup();
  queryClient?.clear();
  queryClient = undefined;
  createSessionBody = undefined;
  createKeyBody = undefined;
  qrSession = null;
  createdSession = null;
});

function renderSetup(autoSession: Session | null = null): void {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  rtl.render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(
        ToastProvider,
        null,
        createElement(CitnWebSetup, {
          sessions: autoSession ? [autoSession] : [],
          autoSession,
          onSessionCreated: (value: Session) => {
            createdSession = value;
          },
          onQrLogin: (value: Session) => {
            qrSession = value;
          },
        }),
      ),
    ),
  );
}

test('a new citn-web session automatically shows its scoped key without another setup click', async () => {
  renderSetup(session);
  await rtl.screen.findByText('Key created');
  assert.equal(createSessionBody, undefined, 'the session already exists');
  assert.deepEqual(createKeyBody, {
    name: 'citn-web-citn-web',
    role: 'operator',
    allowedSessions: ['session-uuid'],
  });
  assert.match(
    (rtl.screen.getByLabelText('backend/.env') as HTMLTextAreaElement).value,
    /OPENWA_SESSION_ID=session-uuid/,
  );
});

test('setup creates one session, scopes its key, and shows a copy-ready backend env', async () => {
  renderSetup();
  rtl.fireEvent.click(rtl.screen.getByRole('button', { name: 'citn-web setup' }));
  const dialog = await rtl.screen.findByRole('dialog');
  rtl.fireEvent.change(rtl.within(dialog).getByLabelText('OpenWA URL'), {
    target: { value: 'http://openwa-api:2785/api' },
  });
  rtl.fireEvent.click(rtl.within(dialog).getByRole('button', { name: 'Create & continue' }));

  await rtl.screen.findByText('Key created');
  assert.deepEqual(createSessionBody, { name: 'citn-web' });
  assert.deepEqual(createKeyBody, {
    name: 'citn-web-citn-web',
    role: 'operator',
    allowedSessions: ['session-uuid'],
  });
  assert.ok(createdSession);
  const env = rtl.screen.getByLabelText('backend/.env') as HTMLTextAreaElement;
  assert.match(env.value, /OPENWA_BASE_URL=http:\/\/openwa-api:2785\n/);
  assert.match(env.value, /OPENWA_API_KEY=owa_k1_new\n/);
  assert.match(env.value, /OPENWA_SESSION_ID=session-uuid\n/);
  assert.match(env.value, /OPENWA_SESSION_NAME=citn-web\n/);

  rtl.fireEvent.click(rtl.screen.getByRole('button', { name: 'QR login' }));
  assert.equal(qrSession?.id, 'session-uuid');
  assert.equal(rtl.screen.queryByRole('dialog'), null);
  assert.equal(document.body.textContent?.includes('owa_k1_new'), false, 'the secret is cleared with the modal');
});
