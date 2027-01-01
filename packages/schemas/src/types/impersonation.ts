import { number, object, string, type z } from 'zod';

import { ApplicationType } from '../db-entries/index.js';

/**
 * The types of the (first-party) applications an admin can be sent to as another user: the ones
 * that run in a browser and therefore sign in through the session cookie of the tenant endpoint.
 */
export const impersonationApplicationTypes: readonly ApplicationType[] = Object.freeze([
  ApplicationType.SPA,
  ApplicationType.Traditional,
  ApplicationType.Protected,
]);

/** What an impersonation link leads to. Stored in the context of its `subject_tokens` row. */
export const impersonationLaunchContextGuard = object({
  applicationId: string(),
  /** The page of the application that starts a sign-in. */
  launchUrl: string().url(),
});

export type ImpersonationLaunchContext = z.infer<typeof impersonationLaunchContextGuard>;

export const createUserImpersonationResponseGuard = object({
  /** The single-use link that signs the browser in as the user, then opens the application. */
  url: string(),
  /** The lifetime of the link in seconds. */
  expiresIn: number(),
});

export type CreateUserImpersonationResponse = z.infer<typeof createUserImpersonationResponseGuard>;
