import { INestApplication, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../configure-app';
import { applyGlobalValidation } from '../config/app-validation';
import { CitnWebCompatibilityController } from '../modules/message/citn-web-compatibility.controller';
import { CitnWebSessionGuard } from '../modules/message/citn-web-session.guard';
import { MessageService } from '../modules/message/message.service';
import { SessionService } from '../modules/session/session.service';
import { SendIdempotencyService } from '../modules/message/idempotency/send-idempotency.service';
import { SessionStatus } from '../modules/session/entities/session.entity';

const session = {
  id: 'session-uuid',
  name: 'citn-web',
  status: SessionStatus.READY,
  phone: '628123456789',
};
const sendText = jest.fn().mockResolvedValue({ messageId: 'message-id', timestamp: 123 });
const findOne = jest.fn().mockResolvedValue(session);
const claim = jest.fn<
  Promise<{ kind: 'claimed'; id: string }>,
  [{ sessionId: string; key: string; requestHash: string }]
>();
const complete = jest.fn().mockResolvedValue(undefined);
const handOver = jest.fn().mockResolvedValue(undefined);

@Module({
  controllers: [CitnWebCompatibilityController],
  providers: [
    CitnWebSessionGuard,
    { provide: MessageService, useValue: { sendText } },
    {
      provide: SessionService,
      useValue: { findOne, engineLoaded: () => true },
    },
    { provide: SendIdempotencyService, useValue: { claim, complete, handOver } },
  ],
})
class CompatibilityTestModule {}

describe('citn-web legacy HTTP stack', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    sendText.mockClear();
    findOne.mockClear();
    claim.mockClear().mockResolvedValue({ kind: 'claimed', id: 'claim-id' });
    complete.mockClear().mockResolvedValue(undefined);
    handOver.mockClear().mockResolvedValue(undefined);
    const module = await Test.createTestingModule({ imports: [CompatibilityTestModule] }).compile();
    app = module.createNestApplication();
    configureApp(app, { dashboard: { distDir: '/nonexistent', enabled: false } });
    // This focused module intentionally omits the production global ApiKeyGuard. Attach the same
    // request property it attaches so the real session guard and controller can be exercised.
    app.use((req: Request, _res: Response, next: NextFunction) => {
      Object.assign(req, {
        apiKey: {
          allowedSessions: req.headers['x-api-key'] === 'unscoped' ? null : ['session-uuid'],
          allowedChats: null,
        },
      });
      next();
    });
    applyGlobalValidation(app);
    await app.init();
  });

  afterEach(async () => {
    await app?.close();
  });

  it('accepts the provider legacy send URL and returns its expected response shape', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/messages/sendText')
      .set('X-API-Key', 'secret')
      .set('X-Idempotency-Key', '')
      .send({ to: '628123456789@c.us', content: 'hello', args: {} })
      .expect(201);
    expect(response.body).toEqual({
      success: true,
      data: 'message-id',
      response: 'message-id',
      messageId: 'message-id',
      timestamp: 123,
    });
    expect(sendText).toHaveBeenCalledWith(
      'session-uuid',
      expect.objectContaining({ chatId: '628123456789@c.us', text: 'hello' }),
    );
  });

  it('maps a non-empty legacy idempotency header for the canonical interceptor', async () => {
    await request(app.getHttpServer())
      .post('/api/sendText')
      .set('X-API-Key', 'secret')
      .set('X-Idempotency-Key', 'citn-web-attempt-1')
      .send({ args: { to: '628123456789@c.us', content: 'hello again' } })
      .expect(201);
    expect(claim).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: 'session-uuid', key: 'citn-web-attempt-1' }),
    );
    expect(claim.mock.calls[0][0].requestHash).toMatch(/^[a-f0-9]{64}$/);
    expect(sendText).toHaveBeenCalledWith(
      'session-uuid',
      expect.objectContaining({ chatId: '628123456789@c.us', text: 'hello again' }),
    );
  });

  it('answers the provider health probe with session state', async () => {
    const response = await request(app.getHttpServer()).get('/health').set('X-API-Key', 'secret').expect(200);
    expect(response.body).toMatchObject({ connected: true, response: 'CONNECTED' });
  });

  it('does not rewrite an unauthenticated health navigation', async () => {
    await request(app.getHttpServer()).get('/health').expect(404);
  });

  it('refuses an unscoped key instead of choosing a session', async () => {
    await request(app.getHttpServer()).get('/health').set('X-API-Key', 'unscoped').expect(403);
    expect(findOne).not.toHaveBeenCalled();
  });
});
