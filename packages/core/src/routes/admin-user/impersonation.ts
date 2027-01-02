import {
  type Application,
  createUserImpersonationResponseGuard,
  impersonationApplicationTypes,
  impersonationLaunchContextGuard,
  PredefinedScope,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { appendPath } from '@silverhand/essentials';
import { addSeconds } from 'date-fns';
import { object, string } from 'zod';

import {
  impersonationLaunchPath,
  impersonationTokenExpiresIn,
  impersonationTokenPrefix,
} from '#src/constants/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import { koaQuotaGuard } from '#src/middleware/koa-quota-guard.js';
import assertThat from '#src/utils/assert-that.js';

import { type ManagementApiRouter, type RouterInitArgs } from '../types.js';

const invalidInput = (details: string) =>
  new RequestError({ code: 'request.invalid_input', status: 400, details });

/** @throws {RequestError} 400 unless the application is a first-party one that runs in a browser. */
const assertImpersonationApplication = ({ type, isThirdParty }: Application) => {
  assertThat(
    !isThirdParty && impersonationApplicationTypes.includes(type),
    invalidInput('Only first-party web applications support impersonation.')
  );
};

/**
 * Keep impersonation links from becoming open redirects: the application may only be opened on an
 * origin it already receives sign-in callbacks on.
 *
 * @throws {RequestError} 400 if the URL is not HTTP(S) or not on the origin of a redirect URI.
 */
const assertLaunchUrl = (launchUrl: string, { oidcClientMetadata }: Application) => {
  const { protocol, origin } = new URL(launchUrl);

  assertThat(
    ['http:', 'https:'].includes(protocol) &&
      oidcClientMetadata.redirectUris.some((uri) => new URL(uri).origin === origin),
    invalidInput('The launch URL must be on the origin of a redirect URI of the application.')
  );
};

export default function adminUserImpersonationRoutes<T extends ManagementApiRouter>(
  ...[router, { envSet, queries, libraries }]: RouterInitArgs<T>
) {
  const {
    applications: { findApplicationById },
    subjectTokens: { insertSubjectToken },
    users: { findUserById },
  } = queries;

  router.post(
    '/users/:userId/impersonations',
    // A session skips the user's password and MFA, so no narrower scope may create one
    koaManagementApiPermission(PredefinedScope.All),
    koaQuotaGuard({ key: 'subjectTokenEnabled', quota: libraries.quota }),
    koaGuard({
      params: object({ userId: string() }),
      body: impersonationLaunchContextGuard,
      response: createUserImpersonationResponseGuard,
      status: [201, 400, 403, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: { applicationId, launchUrl },
      } = ctx.guard;

      const [user, application] = await Promise.all([
        findUserById(userId),
        findApplicationById(applicationId),
      ]);
      assertThat(!user.isSuspended, 'user.suspended', 403);
      assertImpersonationApplication(application);
      assertLaunchUrl(launchUrl, application);

      const { id: token } = await insertSubjectToken({
        id: `${impersonationTokenPrefix}${generateStandardId()}`,
        userId,
        context: { applicationId, launchUrl },
        expiresAt: addSeconds(new Date(), impersonationTokenExpiresIn).valueOf(),
        creatorId: ctx.auth.id,
      });

      const url = appendPath(new URL(envSet.oidc.issuer), impersonationLaunchPath);
      url.searchParams.set('token', token);

      ctx.status = 201;
      ctx.body = { url: url.href, expiresIn: impersonationTokenExpiresIn };
      return next();
    }
  );
}
