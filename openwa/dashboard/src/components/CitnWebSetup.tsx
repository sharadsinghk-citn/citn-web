import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, KeyRound, Loader2, QrCode } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { API_ORIGIN, apiKeyApi, sessionApi, type Session } from '../services/api';
import { citnWebEnv, citnWebKeyName, normalizeCitnWebBaseUrl } from '../utils/citnWeb';
import { copyToClipboard } from '../utils/clipboard';
import { Modal } from './Modal';
import { useToast } from '../hooks/useToast';

interface CitnWebSetupProps {
  sessions: Session[];
  onSessionCreated: (session: Session) => void;
  onQrLogin: (session: Session) => void;
  /** A newly created citn-web session: provision its key immediately and show the result. */
  autoSession?: Session | null;
}

interface SetupResult {
  session: Session;
  apiKey: string;
  env: string;
}

const NEW_SESSION = 'new';
const DEFAULT_SESSION_NAME = 'citn-web';
const defaultOpenWaUrl = () => API_ORIGIN || window.location.origin;

/**
 * A deliberately small onboarding flow for a server-to-server citn-web integration. It uses the
 * same session and API-key APIs as the rest of the dashboard; it does not persist the returned
 * secret in browser storage. The plaintext key exists only in this modal until it is closed.
 */
export function CitnWebSetup({ sessions, onSessionCreated, onQrLogin, autoSession }: CitnWebSetupProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<string>(NEW_SESSION);
  const [sessionName, setSessionName] = useState(DEFAULT_SESSION_NAME);
  const [baseUrl, setBaseUrl] = useState('');
  const [preparedSession, setPreparedSession] = useState<Session | null>(null);
  const [result, setResult] = useState<SetupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<'key' | 'env' | null>(null);
  const busyRef = useRef(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSessionHandled = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  const createKeyForSession = useCallback(async (session: Session, normalizedBaseUrl: string) => {
    const created = await apiKeyApi.create({
      name: citnWebKeyName(session.name),
      role: 'operator',
      allowedSessions: [session.id],
    });
    const env = citnWebEnv({
      baseUrl: normalizedBaseUrl,
      sessionId: session.id,
      sessionName: session.name,
      apiKey: created.apiKey,
    });
    setResult({ session, apiKey: created.apiKey, env });
  }, []);

  const showError = useCallback(
    (err: unknown) => {
      setError(err instanceof Error ? err.message : t('common.unknownError'));
    },
    [t],
  );

  const openSetup = () => {
    const existing = sessions.find(session => session.name === DEFAULT_SESSION_NAME);
    setMode(existing?.id ?? NEW_SESSION);
    setSessionName(existing?.name ?? DEFAULT_SESSION_NAME);
    setBaseUrl(defaultOpenWaUrl());
    setPreparedSession(null);
    setResult(null);
    setError(null);
    setCopied(null);
    setOpen(true);
  };

  const close = () => {
    if (busyRef.current) return;
    setOpen(false);
    setResult(null);
    setPreparedSession(null);
    setError(null);
    setCopied(null);
  };

  const selectedSession = (): Session | null => {
    if (mode === NEW_SESSION) return null;
    if (preparedSession?.id === mode) return preparedSession;
    return sessions.find(session => session.id === mode) ?? null;
  };

  const validNewName = /^[a-zA-Z0-9-]{3,50}$/.test(sessionName.trim());
  const canSubmit =
    !busy && Boolean(baseUrl.trim()) && (mode !== NEW_SESSION ? Boolean(selectedSession()) : validNewName);

  const handleSubmit = async () => {
    if (!canSubmit || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      // Validate before creating anything, so a bad URL cannot leave a half-completed setup.
      const normalizedBaseUrl = normalizeCitnWebBaseUrl(baseUrl);
      let session = selectedSession();
      if (mode === NEW_SESSION) {
        session = await sessionApi.create(sessionName.trim());
        setPreparedSession(session);
        setMode(session.id);
        onSessionCreated(session);
      }
      if (!session) throw new Error(t('citnWeb.selectSession'));
      setSessionName(session.name);
      setBaseUrl(normalizedBaseUrl);
      await createKeyForSession(session, normalizedBaseUrl);
    } catch (err) {
      showError(err);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  // The normal New Session form can create the integration session. In that one case, do not make
  // the operator press a second button just to obtain the one-time key: open the result and create
  // it immediately. The ref makes this effect run once per session, including under React StrictMode.
  useEffect(() => {
    if (!autoSession || autoSessionHandled.current === autoSession.id || busyRef.current) return;
    autoSessionHandled.current = autoSession.id;
    setMode(autoSession.id);
    setSessionName(autoSession.name);
    setPreparedSession(autoSession);
    setBaseUrl(defaultOpenWaUrl());
    setResult(null);
    setError(null);
    setCopied(null);
    setOpen(true);
    busyRef.current = true;
    setBusy(true);
    void (async () => {
      try {
        const normalizedBaseUrl = normalizeCitnWebBaseUrl(defaultOpenWaUrl());
        await createKeyForSession(autoSession, normalizedBaseUrl);
      } catch (err) {
        showError(err);
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    })();
  }, [autoSession, busy, createKeyForSession, showError]);

  const handleCopy = async (value: string, kind: 'key' | 'env') => {
    if (await copyToClipboard(value)) {
      setCopied(kind);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(null), 2000);
    } else {
      toast.error(t('common.copyFailed'));
    }
  };

  const handleQrLogin = () => {
    if (!result) return;
    const session = result.session;
    // Drop the plaintext key and env text before handing control to the existing QR flow.
    setOpen(false);
    setResult(null);
    setPreparedSession(null);
    onQrLogin(session);
  };

  return (
    <>
      <button type="button" className="btn-secondary" onClick={openSetup}>
        <QrCode size={18} />
        {t('citnWeb.setup')}
      </button>
      {open && (
        <Modal
          open
          onClose={close}
          hideCloseButton={busy}
          title={result ? t('citnWeb.keyCreated') : t('citnWeb.setup')}
          closeLabel={t('common.close')}
          footer={
            result ? (
              <>
                <button type="button" className="btn-secondary" onClick={close}>
                  {t('common.close')}
                </button>
                <button type="button" className="btn-primary" onClick={handleQrLogin}>
                  <QrCode size={16} />
                  {t('citnWeb.qrLogin')}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="btn-secondary" onClick={close} disabled={busy}>
                  {t('common.cancel')}
                </button>
                <button type="button" className="btn-primary" onClick={() => void handleSubmit()} disabled={!canSubmit}>
                  {busy ? <Loader2 className="animate-spin" size={16} /> : <KeyRound size={16} />}
                  {t('citnWeb.createContinue')}
                </button>
              </>
            )
          }
        >
          {result ? (
            <div>
              <p>{t('apiKeys.createdHint')}</p>
              <label>{t('citnWeb.apiKey')}</label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <code style={{ flex: 1, padding: '0.75rem', wordBreak: 'break-all' }}>{result.apiKey}</code>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => void handleCopy(result.apiKey, 'key')}
                  aria-label={t('apiKeys.copyKey')}
                >
                  {copied === 'key' ? <Check size={16} /> : <Copy size={16} />}
                </button>
              </div>
              <label htmlFor="citn-web-env">{t('citnWeb.envFile')}</label>
              <textarea
                id="citn-web-env"
                rows={8}
                readOnly
                value={result.env}
                onFocus={event => event.currentTarget.select()}
                style={{ fontFamily: 'monospace', wordBreak: 'break-all' }}
              />
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginTop: '0.5rem' }}>
                <button type="button" className="btn-secondary" onClick={() => void handleCopy(result.env, 'env')}>
                  {copied === 'env' ? <Check size={16} /> : <Copy size={16} />}
                  {t('citnWeb.copyEnv')}
                </button>
                <span className="input-hint">{t('citnWeb.serverOnly')}</span>
              </div>
              <p className="input-hint">
                {t('citnWeb.sessionId')}: <code>{result.session.id}</code>
              </p>
              <p className="input-hint">{t('citnWeb.qrHint')}</p>
            </div>
          ) : (
            <div>
              <p className="input-hint">{t('citnWeb.subtitle')}</p>
              <label htmlFor="citn-web-session-mode">{t('citnWeb.session')}</label>
              <select
                id="citn-web-session-mode"
                value={mode}
                disabled={busy}
                onChange={event => {
                  setMode(event.target.value);
                  setPreparedSession(null);
                  setError(null);
                }}
              >
                <option value={NEW_SESSION}>{t('citnWeb.newSession')}</option>
                {sessions.map(session => (
                  <option key={session.id} value={session.id}>
                    {session.name} ({session.status})
                  </option>
                ))}
              </select>
              {mode === NEW_SESSION ? (
                <>
                  <label htmlFor="citn-web-session-name">{t('citnWeb.sessionName')}</label>
                  <input
                    id="citn-web-session-name"
                    value={sessionName}
                    disabled={busy}
                    onChange={event => setSessionName(event.target.value.toLowerCase().replace(/\s+/g, '-'))}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && canSubmit) void handleSubmit();
                    }}
                  />
                  {sessionName && !validNewName && <p className="input-error">{t('sessions.create.invalidChars')}</p>}
                </>
              ) : (
                <p className="input-hint">{t('citnWeb.existingSession')}</p>
              )}
              <label htmlFor="citn-web-base-url">{t('citnWeb.openwaUrl')}</label>
              <input
                id="citn-web-base-url"
                type="url"
                value={baseUrl}
                disabled={busy}
                placeholder="http://openwa-api:2785"
                title="Use a URL reachable from citn-web's backend, not the citn-web container's localhost"
                onChange={event => setBaseUrl(event.target.value)}
              />
              <p className="input-hint">{t('citnWeb.serverOnly')}</p>
              {error && (
                <p className="input-error" role="alert">
                  {error}
                </p>
              )}
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
