export const prefix = 'Impersonation';
export type Prefix = typeof prefix;

export enum Type {
  /** An impersonation link was opened and the browser got a session as the impersonated user. */
  Launch = 'Launch',
}

export type LogKey = `${Prefix}.${Type}`;
