/**
 * Domain policy used by the JS layer before a request reaches the platform.
 *
 * Native mode (iOS and Android, mirrored by the native policies):
 * - The relying party id must be one of the configured domains.
 * - The origin must be `https://<configured domain>` whose host is the relying party id or a subdomain of it.
 *
 * Browser mode (web platform): the browser stays the authority on WebAuthn origin rules. The JS layer only
 * checks that the origin is the page's HTTPS origin and that the relying party id is that host or a parent
 * domain of it. The browser then applies the full public suffix rules.
 */

export const PASSKEY_SECURITY_ERROR = 'SecurityError';

export type PasskeyDomainMode = 'native' | 'browser';

/**
 * Common multi-label public suffixes, used as an early check in browser mode only.
 * The browser applies the complete list afterwards.
 */
const PUBLIC_SUFFIXES = new Set<string>([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'me.uk',
  'ltd.uk',
  'plc.uk',
  'net.uk',
  'sch.uk',
  'com.au',
  'net.au',
  'org.au',
  'edu.au',
  'gov.au',
  'co.nz',
  'org.nz',
  'net.nz',
  'co.jp',
  'ne.jp',
  'or.jp',
  'ac.jp',
  'go.jp',
  'com.br',
  'net.br',
  'org.br',
  'gov.br',
  'com.cn',
  'net.cn',
  'org.cn',
  'gov.cn',
  'co.in',
  'net.in',
  'org.in',
  'co.za',
  'com.mx',
  'com.ar',
  'com.tr',
  'com.sg',
  'com.hk',
  'com.tw',
  'co.kr',
  'or.kr',
  'co.id',
  'com.my',
  'com.ph',
  'com.vn',
  'com.ua',
  'co.il',
  'github.io',
  'gitlab.io',
  'herokuapp.com',
  'vercel.app',
  'netlify.app',
  'pages.dev',
  'workers.dev',
  'web.app',
  'firebaseapp.com',
  'appspot.com',
  'cloudfront.net',
  'azurewebsites.net',
  'blogspot.com',
  's3.amazonaws.com',
  'ngrok.io',
  'ngrok-free.app',
  'myshopify.com',
]);

export class PasskeyDomainError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = code;
    this.code = code;
  }
}

export interface ResolvedPasskeyDomain {
  rpId: string;
  origin: string;
}

function isPresent(value: string | undefined): value is string {
  return typeof value === 'string' && value.trim() !== '';
}

export function normalizeDomainValue(value: string | undefined | null): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  let normalized = value.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }

  if (normalized.includes('://')) {
    try {
      normalized = new URL(normalized).hostname.toLowerCase();
    } catch {
      return undefined;
    }
  }

  normalized = normalized.replace(/\.$/u, '');
  return normalized || undefined;
}

function isValidHostname(value: string): boolean {
  if (value.length > 253 || /^[0-9.]+$/u.test(value) || value.includes(':')) {
    return false;
  }

  if (!value.includes('.') && value !== 'localhost') {
    return false;
  }

  return value.split('.').every((label) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/u.test(label));
}

function isRpIdForHost(rpId: string, host: string, mode: PasskeyDomainMode): boolean {
  if (rpId === host) {
    return mode === 'native' || !PUBLIC_SUFFIXES.has(rpId);
  }

  if (!host.endsWith(`.${rpId}`)) {
    return false;
  }

  return mode === 'native' || (rpId.includes('.') && !PUBLIC_SUFFIXES.has(rpId));
}

function configuredHosts(domains: readonly string[] | undefined): string[] {
  const hosts: string[] = [];
  for (const value of domains ?? []) {
    const host = normalizeDomainValue(value);
    if (host && isValidHostname(host) && !hosts.includes(host)) {
      hosts.push(host);
    }
  }
  return hosts;
}

function originHostOf(origin: string, mode: PasskeyDomainMode): string | undefined {
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return undefined;
  }

  const hasExtraParts =
    url.username !== '' ||
    url.password !== '' ||
    url.search !== '' ||
    url.hash !== '' ||
    (url.pathname !== '' && url.pathname !== '/') ||
    (mode === 'native' && url.port !== '' && url.port !== '443');

  if (url.protocol !== 'https:' || hasExtraParts) {
    return undefined;
  }

  return url.hostname.toLowerCase().replace(/\.$/u, '');
}

/**
 * Resolve and validate the relying party id and origin of a request against the configured domains.
 * Throws a PasskeyDomainError with code `SecurityError` when the request is outside the configured set.
 */
export function resolvePasskeyDomain(
  domains: readonly string[] | undefined,
  rpId: string | undefined,
  origin: string | undefined,
  mode: PasskeyDomainMode = 'native',
): ResolvedPasskeyDomain {
  const hosts = configuredHosts(domains);
  if (hosts.length === 0) {
    throw new PasskeyDomainError(PASSKEY_SECURITY_ERROR, 'No passkey domains are configured for this app.');
  }

  let originHost: string | undefined;
  let resolvedOrigin: string | undefined;
  if (isPresent(origin)) {
    originHost = originHostOf(origin.trim(), mode);
    if (!originHost || !hosts.includes(originHost)) {
      throw new PasskeyDomainError(
        PASSKEY_SECURITY_ERROR,
        'The request origin must be an HTTPS origin of a configured passkey domain.',
      );
    }
    resolvedOrigin = mode === 'browser' ? new URL(origin.trim()).origin : `https://${originHost}`;
  }

  const requestedRpId = isPresent(rpId) ? normalizeDomainValue(rpId) : undefined;
  if (isPresent(rpId) && (!requestedRpId || !isValidHostname(requestedRpId))) {
    throw new PasskeyDomainError(PASSKEY_SECURITY_ERROR, 'The relying party id is not a valid domain.');
  }

  const effectiveRpId = requestedRpId ?? originHost;
  if (!effectiveRpId) {
    throw new PasskeyDomainError('DataError', 'A relying party id or HTTPS origin is required.');
  }

  if (mode === 'native' && !hosts.includes(effectiveRpId)) {
    throw new PasskeyDomainError(
      PASSKEY_SECURITY_ERROR,
      'The relying party id must be one of the configured passkey domains.',
    );
  }

  if (originHost && resolvedOrigin) {
    if (!isRpIdForHost(effectiveRpId, originHost, mode)) {
      throw new PasskeyDomainError(PASSKEY_SECURITY_ERROR, 'The relying party id does not match the request origin.');
    }
    return { origin: resolvedOrigin, rpId: effectiveRpId };
  }

  const candidates = hosts.filter((host) => isRpIdForHost(effectiveRpId, host, mode));
  const host = candidates.includes(effectiveRpId) ? effectiveRpId : candidates[0];
  if (!host) {
    throw new PasskeyDomainError(
      PASSKEY_SECURITY_ERROR,
      'The relying party id is not within the configured passkey domains.',
    );
  }

  return { origin: `https://${host}`, rpId: effectiveRpId };
}

/**
 * Domain mode for a runtime platform.
 */
export function domainModeForPlatform(platform: string | undefined): PasskeyDomainMode {
  return platform === 'web' ? 'browser' : 'native';
}

/**
 * Origin to validate for a request.
 *
 * On the web platform, when both the relying party id and the origin are omitted, the page origin is used,
 * matching the browser default. It still goes through resolvePasskeyDomain, so it must be an HTTPS origin
 * of a configured domain. Native platforms never use the webview location.
 */
export function fallbackRequestOrigin(
  platform: string | undefined,
  rpId: string | undefined,
  origin: string | undefined,
  locationOrigin: string | undefined,
): string | undefined {
  if (isPresent(origin) || isPresent(rpId) || platform !== 'web') {
    return origin;
  }

  return isPresent(locationOrigin) ? locationOrigin : origin;
}
