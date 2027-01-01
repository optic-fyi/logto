import { type Application, ApplicationType, type CreateSubjectToken } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockApplication, mockUser } from '#src/__mocks__/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const webApplication: Application = {
  ...mockApplication,
  type: ApplicationType.SPA,
  isThirdParty: false,
  oidcClientMetadata: {
    redirectUris: ['https://app.example.com/callback', 'io.logto.app://callback'],
    postLogoutRedirectUris: [],
  },
};

const findUserById = jest.fn(async () => mockUser);
const findApplicationById = jest.fn(async () => webApplication);
const insertSubjectToken = jest.fn(async (data: CreateSubjectToken) => ({
  ...data,
  tenantId: 'mock_id',
  context: data.context ?? {},
  consumedAt: null,
  createdAt: Date.now(),
}));

const routes = await pickDefault(import('./impersonation.js'));
const tenantContext = new MockTenant(undefined, {
  users: { findUserById },
  applications: { findApplicationById },
  subjectTokens: { insertSubjectToken },
});
const requester = createRequester({
  authedRoutes: routes,
  tenantContext,
  middlewares: [koaI18next(), koaErrorHandler()],
});

const launchUrl = 'https://app.example.com/sign-in';
const createImpersonation = async (body = {}) =>
  requester
    .post(`/users/${mockUser.id}/impersonations`)
    .send({ applicationId: webApplication.id, launchUrl, ...body });

describe('POST /users/:userId/impersonations', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  // If this fails: the returned link does not carry the token that was stored for the user
  it('returns a link to the stored token', async () => {
    const response = await createImpersonation();

    expect(response.status).toBe(201);
    const [[stored] = []] = insertSubjectToken.mock.calls;
    expect(stored).toMatchObject({
      userId: mockUser.id,
      context: { applicationId: webApplication.id, launchUrl },
    });
    const url = new URL(String(response.body.url));
    expect(url.pathname).toMatch(/\/oidc\/impersonate$/);
    expect(url.searchParams.get('token')).toBe(stored?.id);
  });

  // If this fails: impersonation links work as open redirects
  it.each([
    'https://evil.example.com/',
    'https://app.example.com.evil.com/',
    'http://app.example.com/',
    'io.logto.app://callback',
    'data:text/html,hi',
    'not-a-url',
    '',
  ])('rejects the launch URL %p', async (launchUrl) => {
    const response = await createImpersonation({ launchUrl });

    expect(response.status).toBe(400);
    expect(insertSubjectToken).not.toHaveBeenCalled();
  });

  // If this fails: links are issued for applications that cannot pick up the browser session, or
  // that would receive the identity of a user who did not consent
  it.each([
    { type: ApplicationType.Native },
    { type: ApplicationType.MachineToMachine },
    { type: ApplicationType.SAML },
    { isThirdParty: true },
  ])('rejects the application %p', async (override) => {
    findApplicationById.mockResolvedValueOnce({ ...webApplication, ...override });
    const response = await createImpersonation();

    expect(response.status).toBe(400);
    expect(insertSubjectToken).not.toHaveBeenCalled();
  });

  // If this fails: impersonation works around a suspension
  it('rejects a suspended user', async () => {
    findUserById.mockResolvedValueOnce({ ...mockUser, isSuspended: true });
    const response = await createImpersonation();

    expect(response.status).toBe(403);
    expect(insertSubjectToken).not.toHaveBeenCalled();
  });
});
