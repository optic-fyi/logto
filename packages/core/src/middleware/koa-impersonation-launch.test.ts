import { type SubjectToken } from '@logto/schemas';
import type { Nullable } from '@silverhand/essentials';
import { Provider } from 'oidc-provider';
import request from 'supertest';

import { MockQueries } from '#src/test-utils/tenant.js';

import koaAuditLog from './koa-audit-log.js';
import koaImpersonationLaunch from './koa-impersonation-launch.js';
import koaOidcCookies from './koa-oidc-cookies.js';

const { jest } = import.meta;

const userId = 'user-id';
const launchUrl = 'https://app.example.com/sign-in';
const launchToken: SubjectToken = {
  tenantId: 'mock_id',
  id: 'imp_token',
  userId,
  creatorId: 'admin-id',
  context: { applicationId: 'app-id', launchUrl },
  expiresAt: Date.now() + 60_000,
  consumedAt: Date.now(),
  createdAt: Date.now(),
};

const consumeSubjectToken = jest.fn<Promise<Nullable<SubjectToken>>, [string]>();
const insertLog = jest.fn();
const queries = new MockQueries({
  subjectTokens: { consumeSubjectToken },
  logs: { insertLog },
});

const provider = new Provider('http://localhost', { cookies: { keys: ['key'] } });
provider.use(koaOidcCookies(provider));
provider.use(koaAuditLog(queries));
provider.use(
  koaImpersonationLaunch(provider, queries, {
    sameSite: 'lax',
    path: '/',
    signed: true,
    overwrite: true,
  })
);

const getCookies = (response: request.Response) =>
  ([] as string[]).concat(response.headers['set-cookie'] ?? []);

const launch = async (query = '?token=imp_token', cookies: string[] = []) =>
  request(provider.callback()).get(`/impersonate${query}`).set('Cookie', cookies);

const getSessionId = (cookies: string[]) =>
  cookies.find((cookie) => cookie.startsWith('_session='))?.match(/^_session=([^;]+)/)?.[1] ?? '';

describe('koaImpersonationLaunch()', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  // If this fails: the admin reaches the application without being signed in as the user
  it('signs the browser in as the user and opens the application', async () => {
    consumeSubjectToken.mockResolvedValueOnce(launchToken);
    const response = await launch();

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(launchUrl);
    const session = await provider.Session.find(getSessionId(getCookies(response)));
    expect(session?.accountId).toBe(userId);
  });

  // If this fails: nobody can tell which admin acted as the user
  it('logs who impersonated whom', async () => {
    consumeSubjectToken.mockResolvedValueOnce(launchToken);
    await launch();

    expect(insertLog).toHaveBeenCalledWith(
      expect.objectContaining({
        key: 'Impersonation.Launch',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- asymmetric matcher
        payload: expect.objectContaining({
          result: 'Success',
          userId,
          applicationId: 'app-id',
          impersonatorId: 'admin-id',
        }),
      })
    );
  });

  // If this fails: the session of the previous user stays alive without a browser that can end it
  it('destroys the previous session of the browser', async () => {
    consumeSubjectToken.mockResolvedValue(launchToken);
    const cookies = getCookies(await launch()).map((cookie) => cookie.split(';')[0] ?? '');
    const previousId = getSessionId(cookies);
    expect(await provider.Session.find(previousId)).toBeTruthy();

    const response = await launch(undefined, cookies);

    expect(getSessionId(getCookies(response))).not.toBe(previousId);
    expect(await provider.Session.find(previousId)).toBeUndefined();
  });

  // If this fails: an expired or used link, or a plain subject token, signs the browser in
  it.each(['', '?token=', '?token=sub_token', '?token=imp_used', '?token=imp_a&token=imp_b'])(
    'rejects %p without a session',
    async (query) => {
      consumeSubjectToken.mockResolvedValue(null);
      const response = await launch(query);

      expect(response.status).toBe(400);
      expect(getSessionId(getCookies(response))).toBe('');
      expect(consumeSubjectToken).not.toHaveBeenCalledWith('sub_token');
    }
  );
});
