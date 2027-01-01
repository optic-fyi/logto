import { getDefaultLaunchUrl, isLaunchUrlValid } from './utils';

const buildApplication = (redirectUris: string[], customData = {}) => ({
  customData,
  oidcClientMetadata: { redirectUris, postLogoutRedirectUris: [] },
});

describe('getDefaultLaunchUrl()', () => {
  // If this fails: admins land on a page that does not start a sign-in despite configuring one
  it('prefers the configured login URI', () => {
    const initiateLoginUri = 'https://app.example.com/sign-in';
    expect(
      getDefaultLaunchUrl(
        buildApplication(['https://app.example.com/callback'], { initiateLoginUri })
      )
    ).toBe(initiateLoginUri);
  });

  // If this fails: a stale or malformed configured URI is suggested, which the API rejects
  it.each(['https://other.example.com/sign-in', 'not-a-url', 1])(
    'ignores the unusable login URI %p',
    (initiateLoginUri) => {
      expect(
        getDefaultLaunchUrl(
          buildApplication(['https://app.example.com/callback'], { initiateLoginUri })
        )
      ).toBe('https://app.example.com/');
    }
  );

  // If this fails: applications that cannot be opened in a browser tab are offered
  it.each([[[]], [['io.logto.app://callback']], [['https://*.example.com/callback']]])(
    'returns nothing for the redirect URIs %p',
    (redirectUris) => {
      expect(getDefaultLaunchUrl(buildApplication(redirectUris))).toBeUndefined();
    }
  );
});

describe('isLaunchUrlValid()', () => {
  // If this fails: the modal submits URLs the API rejects
  it.each([
    '',
    'https://app.example.com.evil.com/',
    'http://app.example.com/',
    'data:text/html,hi',
  ])('rejects %p', (launchUrl) => {
    expect(
      isLaunchUrlValid(launchUrl, buildApplication(['https://app.example.com/callback']))
    ).toBe(false);
  });
});
