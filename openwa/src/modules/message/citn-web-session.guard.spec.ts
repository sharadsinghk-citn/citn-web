import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { CitnWebSessionGuard } from './citn-web-session.guard';
import { SessionService } from '../session/session.service';

function context(request: Record<string, unknown>): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => request }) } as ExecutionContext;
}

describe('CitnWebSessionGuard', () => {
  const session = { id: 'session-uuid', name: 'citn-web', status: 'ready' };
  const findOne = jest.fn().mockResolvedValue(session);
  const guard = new CitnWebSessionGuard({ findOne } as unknown as SessionService);

  beforeEach(() => findOne.mockClear());

  it('attaches the sole allowed session and the idempotency/proxy session param', async () => {
    const request: Record<string, unknown> = {
      apiKey: { allowedSessions: ['session-uuid'] },
      params: {},
    };
    await expect(guard.canActivate(context(request))).resolves.toBe(true);
    expect(findOne).toHaveBeenCalledWith('session-uuid');
    expect(request.params).toEqual({ sessionId: 'session-uuid' });
    expect(request.citnWebSession).toBe(session);
  });

  it.each([null, [], ['one', 'two']])('fails closed for an unscoped or multi-session key: %p', async allowed => {
    const request: Record<string, unknown> = { apiKey: { allowedSessions: allowed }, params: {} };
    await expect(guard.canActivate(context(request))).rejects.toBeInstanceOf(ForbiddenException);
    expect(findOne).not.toHaveBeenCalled();
  });

  it('fails closed when the global guard did not attach a key', async () => {
    await expect(guard.canActivate(context({ params: {} }))).rejects.toBeInstanceOf(ForbiddenException);
    expect(findOne).not.toHaveBeenCalled();
  });
});
