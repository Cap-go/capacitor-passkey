import { describe, expect, test } from 'bun:test';

import {
  domainModeForPlatform,
  fallbackRequestOrigin,
  PasskeyDomainError,
  resolvePasskeyDomain,
} from '../src/domain-policy';

const domains = ['signin.example.com', 'example.com', 'shop.example.co.uk'];

function code(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof PasskeyDomainError ? error.code : 'other';
  }
  return undefined;
}

describe('resolvePasskeyDomain (native mode)', () => {
  test('accepts a configured domain as rpId and derives its origin', () => {
    expect(resolvePasskeyDomain(domains, 'signin.example.com', undefined)).toEqual({
      origin: 'https://signin.example.com',
      rpId: 'signin.example.com',
    });
  });

  test('accepts a configured parent rpId with a configured subdomain origin', () => {
    expect(resolvePasskeyDomain(domains, 'example.com', 'https://signin.example.com')).toEqual({
      origin: 'https://signin.example.com',
      rpId: 'example.com',
    });
  });

  test('derives rpId from a configured origin when rpId is omitted', () => {
    expect(resolvePasskeyDomain(domains, undefined, 'https://signin.example.com')).toEqual({
      origin: 'https://signin.example.com',
      rpId: 'signin.example.com',
    });
  });

  test('normalizes case and trailing dots', () => {
    expect(resolvePasskeyDomain(['Signin.Example.com'], 'SIGNIN.example.com.', undefined).rpId).toBe(
      'signin.example.com',
    );
  });

  test('rejects an rpId that is not itself a configured domain', () => {
    expect(code(() => resolvePasskeyDomain(['signin.example.com'], 'example.com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'evil.com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'other.example.com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'evil.signin.example.com', undefined))).toBe('SecurityError');
  });

  test('rejects public suffixes even when they are not in any list', () => {
    expect(code(() => resolvePasskeyDomain(['login.example.co.th'], 'co.th', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(['login.example.co.ke'], 'co.ke', 'https://login.example.co.ke'))).toBe(
      'SecurityError',
    );
    expect(code(() => resolvePasskeyDomain(domains, 'com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(['example.co.ke'], 'example.co.ke', undefined))).toBeUndefined();
  });

  test('rejects an origin that is not an HTTPS origin of a configured domain', () => {
    const bad = [
      'https://evil.com',
      'https://other.example.com',
      'http://signin.example.com',
      'capacitor://localhost',
      'https://signin.example.com.evil.com',
      'https://evil.com@signin.example.com',
      'https://signin.example.com:8443',
      'https://signin.example.com/path',
      'not a url',
    ];
    for (const origin of bad) {
      expect(code(() => resolvePasskeyDomain(domains, 'example.com', origin))).toBe('SecurityError');
    }
  });

  test('rejects an rpId that is not the origin host or a parent of it', () => {
    expect(code(() => resolvePasskeyDomain(domains, 'shop.example.co.uk', 'https://signin.example.com'))).toBe(
      'SecurityError',
    );
    expect(code(() => resolvePasskeyDomain(domains, 'signin.example.com', 'https://example.com'))).toBe(
      'SecurityError',
    );
  });

  test('rejects malformed rpId values', () => {
    expect(code(() => resolvePasskeyDomain(domains, 'signin.example.com:8443', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'signin.example.com/x', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, '127.0.0.1', undefined))).toBe('SecurityError');
  });

  test('fails closed when no domains are configured', () => {
    expect(code(() => resolvePasskeyDomain([], 'example.com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(undefined, 'example.com', undefined))).toBe('SecurityError');
  });

  test('requires an rpId or an origin', () => {
    expect(code(() => resolvePasskeyDomain(domains, undefined, undefined))).toBe('DataError');
  });

  test('supports localhost only when it is configured', () => {
    expect(resolvePasskeyDomain(['localhost'], 'localhost', undefined).rpId).toBe('localhost');
    expect(code(() => resolvePasskeyDomain(domains, 'localhost', undefined))).toBe('SecurityError');
  });
});

describe('resolvePasskeyDomain (browser mode)', () => {
  const page = ['signin.example.com'];

  test('accepts the page host and a parent domain of it', () => {
    expect(resolvePasskeyDomain(page, 'signin.example.com', undefined, 'browser').rpId).toBe('signin.example.com');
    expect(resolvePasskeyDomain(page, 'example.com', 'https://signin.example.com', 'browser')).toEqual({
      origin: 'https://signin.example.com',
      rpId: 'example.com',
    });
  });

  test('keeps a non-default port on the page origin', () => {
    expect(resolvePasskeyDomain(page, undefined, 'https://signin.example.com:8443', 'browser')).toEqual({
      origin: 'https://signin.example.com:8443',
      rpId: 'signin.example.com',
    });
  });

  test('rejects other hosts, plain HTTP and known public suffixes', () => {
    expect(code(() => resolvePasskeyDomain(page, 'evil.com', undefined, 'browser'))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(page, undefined, 'http://signin.example.com', 'browser'))).toBe(
      'SecurityError',
    );
    expect(code(() => resolvePasskeyDomain(page, 'com', undefined, 'browser'))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(['shop.example.co.uk'], 'co.uk', undefined, 'browser'))).toBe(
      'SecurityError',
    );
  });
});

describe('domainModeForPlatform', () => {
  test('maps web to browser mode and everything else to native mode', () => {
    expect(domainModeForPlatform('web')).toBe('browser');
    expect(domainModeForPlatform('ios')).toBe('native');
    expect(domainModeForPlatform('android')).toBe('native');
    expect(domainModeForPlatform(undefined)).toBe('native');
  });
});

describe('fallbackRequestOrigin', () => {
  test('uses the page origin on web when rpId and origin are omitted', () => {
    expect(fallbackRequestOrigin('web', undefined, undefined, 'https://signin.example.com')).toBe(
      'https://signin.example.com',
    );
    expect(fallbackRequestOrigin('web', '', '  ', 'https://signin.example.com')).toBe('https://signin.example.com');
  });

  test('keeps the caller values when either is provided', () => {
    expect(fallbackRequestOrigin('web', 'example.com', undefined, 'https://signin.example.com')).toBeUndefined();
    expect(fallbackRequestOrigin('web', undefined, 'https://other.example.com', 'https://signin.example.com')).toBe(
      'https://other.example.com',
    );
  });

  test('never uses the webview location on native platforms', () => {
    expect(fallbackRequestOrigin('ios', undefined, undefined, 'capacitor://localhost')).toBeUndefined();
    expect(fallbackRequestOrigin('android', undefined, undefined, 'https://localhost')).toBeUndefined();
  });

  test('the web fallback resolves on a configured HTTPS host', () => {
    const origin = fallbackRequestOrigin('web', undefined, undefined, 'https://signin.example.com');
    expect(resolvePasskeyDomain(['signin.example.com'], undefined, origin, 'browser')).toEqual({
      origin: 'https://signin.example.com',
      rpId: 'signin.example.com',
    });
  });

  test('the web fallback is still rejected when not HTTPS or not configured', () => {
    const insecure = fallbackRequestOrigin('web', undefined, undefined, 'http://signin.example.com');
    expect(code(() => resolvePasskeyDomain(['signin.example.com'], undefined, insecure, 'browser'))).toBe(
      'SecurityError',
    );
    const other = fallbackRequestOrigin('web', undefined, undefined, 'https://evil.com');
    expect(code(() => resolvePasskeyDomain(['signin.example.com'], undefined, other, 'browser'))).toBe('SecurityError');
  });

  test('native requests without rpId or origin still need one of them', () => {
    const origin = fallbackRequestOrigin('ios', undefined, undefined, 'capacitor://localhost');
    expect(code(() => resolvePasskeyDomain(['signin.example.com'], undefined, origin))).toBe('DataError');
  });
});
