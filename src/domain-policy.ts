/**
 * Domain policy shared by the JS layer. The native layers implement the same rules.
 *
 * - The origin of a request must be `https://<configured domain>`.
 * - The relying party id must be that domain or a registrable suffix of it.
 */

export const PASSKEY_SECURITY_ERROR = 'SecurityError';

/**
 * Common multi-label public suffixes. A relying party id can never be one of these
 * (unless it is the full configured host, which is checked separately).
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

  return value.split('.').every((label) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/u.test(label));
}

function isPublicSuffix(value: string): boolean {
  return PUBLIC_SUFFIXES.has(value) || (!value.includes('.') && value !== 'localhost');
}

function isAllowedRpIdForHost(rpId: string, host: string): boolean {
  if (rpId === host) {
    return !PUBLIC_SUFFIXES.has(rpId) && (rpId.includes('.') || rpId === 'localhost');
  }

  return host.endsWith(`.${rpId}`) && !isPublicSuffix(rpId);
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

function originHostOf(origin: string): string | undefined {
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
    (url.port !== '' && url.port !== '443');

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
): ResolvedPasskeyDomain {
  const hosts = configuredHosts(domains);
  if (hosts.length === 0) {
    throw new PasskeyDomainError(PASSKEY_SECURITY_ERROR, 'No passkey domains are configured for this app.');
  }

  let originHost: string | undefined;
  if (typeof origin === 'string' && origin.trim() !== '') {
    originHost = originHostOf(origin.trim());
    if (!originHost || !hosts.includes(originHost)) {
      throw new PasskeyDomainError(
        PASSKEY_SECURITY_ERROR,
        'The request origin must be an HTTPS origin of a configured passkey domain.',
      );
    }
  }

  const requestedRpId = typeof rpId === 'string' && rpId.trim() !== '' ? normalizeDomainValue(rpId) : undefined;
  if (typeof rpId === 'string' && rpId.trim() !== '' && (!requestedRpId || !isValidHostname(requestedRpId))) {
    throw new PasskeyDomainError(PASSKEY_SECURITY_ERROR, 'The relying party id is not a valid domain.');
  }

  const effectiveRpId = requestedRpId ?? originHost;
  if (!effectiveRpId) {
    throw new PasskeyDomainError('DataError', 'A relying party id or HTTPS origin is required.');
  }

  if (originHost) {
    if (!isAllowedRpIdForHost(effectiveRpId, originHost)) {
      throw new PasskeyDomainError(PASSKEY_SECURITY_ERROR, 'The relying party id does not match the request origin.');
    }
    return { origin: `https://${originHost}`, rpId: effectiveRpId };
  }

  const candidates = hosts.filter((host) => isAllowedRpIdForHost(effectiveRpId, host));
  const host = candidates.includes(effectiveRpId) ? effectiveRpId : candidates[0];
  if (!host) {
    throw new PasskeyDomainError(
      PASSKEY_SECURITY_ERROR,
      'The relying party id is not within the configured passkey domains.',
    );
  }

  return { origin: `https://${host}`, rpId: effectiveRpId };
}
