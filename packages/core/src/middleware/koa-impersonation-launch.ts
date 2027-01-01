import { impersonation, impersonationLaunchContextGuard } from '@logto/schemas';
import type { MiddlewareType } from 'koa';
import { errors, type Provider } from 'oidc-provider';

import {
  impersonationLaunchPath,
  impersonationSessionTtl,
  impersonationTokenPrefix,
} from '#src/constants/index.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

import { assertLogContext } from './koa-audit-log.js';

/**
 * Serve the impersonation links created by `POST /api/users/:userId/impersonations`: replace the
 * OIDC session of the browser with a new one of the impersonated user, then redirect to the
 * application. The application's own sign-in finds that session and completes without a prompt, so
 * its `state` and PKCE checks stay intact.
 *
 * Register on the provider after `koaOidcCookies()` (the session cookie is signed) and
 * `koaAuditLog()` (every launch is logged).
 *
 * @throws {errors.InvalidRequest} if the token is missing, unknown, expired or already used.
 */
export default function koaImpersonationLaunch<StateT, ContextT>(
  provider: Provider,
  { subjectTokens: { consumeSubjectToken } }: Queries,
  cookieOptions: Readonly<{ sameSite: 'lax'; path: string; signed: boolean; overwrite: boolean }>
): MiddlewareType<StateT, ContextT> {
  return async (ctx, next) => {
    if (ctx.method !== 'GET' || ctx.path !== impersonationLaunchPath) {
      return next();
    }

    assertLogContext(ctx);
    const log = ctx.createLog(`${impersonation.prefix}.${impersonation.Type.Launch}`);

    const { token } = ctx.query;
    const launchToken =
      typeof token === 'string' && token.startsWith(impersonationTokenPrefix)
        ? await consumeSubjectToken(token)
        : null;
    assertThat(
      launchToken,
      new errors.InvalidRequest('the impersonation link is invalid, expired or already used')
    );

    const { userId, creatorId, context } = launchToken;
    const { applicationId, launchUrl } = impersonationLaunchContextGuard.parse(context);
    log.append({ userId, applicationId, impersonatorId: creatorId });

    const previousSession = await provider.Session.get(ctx);
    if (previousSession.accountId) {
      await previousSession.destroy();
    }

    const session = new provider.Session();
    // `transient` keeps the cookie to the lifetime of the browser
    session.loginAccount({ accountId: userId, transient: true });
    await session.save(impersonationSessionTtl);
    ctx.cookies.set(provider.cookieName('session'), session.jti, cookieOptions);

    ctx.set('Cache-Control', 'no-store');
    ctx.set('Referrer-Policy', 'no-referrer');
    ctx.redirect(launchUrl);
  };
}
