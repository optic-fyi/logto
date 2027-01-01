import { type Application } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';

type LaunchableApplication = Pick<Application, 'customData' | 'oidcClientMetadata'>;

/** The origins an application may be opened on: those of its HTTP(S) redirect URIs. */
const getLaunchOrigins = ({ oidcClientMetadata }: LaunchableApplication): string[] =>
  oidcClientMetadata.redirectUris
    // A wildcard pattern does not name an origin that can be opened
    .filter((uri) => /^https?:/.test(uri) && !uri.includes('*'))
    .map((uri) => new URL(uri).origin);

/** Whether the Management API would accept the URL as the launch URL of the application. */
export const isLaunchUrlValid = (launchUrl: string, application: LaunchableApplication) => {
  const url = trySafe(() => new URL(launchUrl));

  return Boolean(url && getLaunchOrigins(application).includes(url.origin));
};

/**
 * The URL to suggest for opening an application: the `initiateLoginUri` of its custom data, or the
 * root of its first redirect URI. `undefined` if the application has nothing that can be opened.
 */
export const getDefaultLaunchUrl = (application: LaunchableApplication): string | undefined => {
  const { initiateLoginUri } = application.customData;

  if (typeof initiateLoginUri === 'string' && isLaunchUrlValid(initiateLoginUri, application)) {
    return initiateLoginUri;
  }

  const [origin] = getLaunchOrigins(application);

  return origin && `${origin}/`;
};
