import { CitnWebCompatibilityController } from './citn-web-compatibility.controller';
import { CitnWebRequest } from './citn-web-session.guard';
import { MessageService } from './message.service';
import { SessionService } from '../session/session.service';
import { SendTextMessageDto } from './dto';

describe('CitnWebCompatibilityController', () => {
  const session = {
    id: 'session-uuid',
    name: 'citn-web',
    status: 'ready',
    phone: '628123456789',
  };
  const sendText = jest.fn().mockResolvedValue({ messageId: 'message-id', timestamp: 123 });
  const engineLoaded = jest.fn().mockReturnValue(true);
  const controller = new CitnWebCompatibilityController(
    { sendText } as unknown as MessageService,
    { engineLoaded } as unknown as SessionService,
  );
  const request = { citnWebSession: session } as CitnWebRequest;

  beforeEach(() => {
    sendText.mockClear();
    engineLoaded.mockClear();
    engineLoaded.mockReturnValue(true);
  });

  it('reports a connected session in both legacy health shapes', () => {
    expect(controller.health(request)).toMatchObject({
      connected: true,
      response: 'CONNECTED',
      session: { id: 'session-uuid', ready: true, state: 'CONNECTED' },
    });
    expect(controller.connectionState(request)).toMatchObject({ connected: true, response: 'CONNECTED' });
  });

  it('maps a ready session without a live engine to not connected', () => {
    engineLoaded.mockReturnValue(false);
    expect(controller.health(request)).toMatchObject({ connected: false, response: 'READY' });
  });

  it('sends through the current message service and returns the legacy message id fields', async () => {
    const dto = { chatId: '628123456789@c.us', text: 'hello' } as SendTextMessageDto;
    await expect(controller.sendLegacyText(request, dto)).resolves.toEqual({
      success: true,
      data: 'message-id',
      response: 'message-id',
      messageId: 'message-id',
      timestamp: 123,
    });
    expect(sendText).toHaveBeenCalledWith('session-uuid', dto);
  });
});
