import { describe, expect, test } from 'bun:test';

import { PasskeyDomainError, resolvePasskeyDomain } from '../src/domain-policy';

const domains = ['signin.example.com', 'shop.example.co.uk'];

function code(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof PasskeyDomainError ? error.code : 'other';
  }
  return undefined;
}

describe('resolvePasskeyDomain', () => {
  test('accepts the configured domain as rpId and derives its origin', () => {
    expect(resolvePasskeyDomain(domains, 'signin.example.com', undefined)).toEqual({
      origin: 'https://signin.example.com',
      rpId: 'signin.example.com',
    });
  });

  test('accepts a registrable suffix of a configured domain', () => {
    expect(resolvePasskeyDomain(domains, 'example.com', undefined)).toEqual({
      origin: 'https://signin.example.com',
      rpId: 'example.com',
    });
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

  test('rejects an rpId outside the configured domains', () => {
    expect(code(() => resolvePasskeyDomain(domains, 'evil.com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'notexample.com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'other.example.com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'evil.signin.example.com', undefined))).toBe('SecurityError');
  });

  test('rejects public suffixes as rpId', () => {
    expect(code(() => resolvePasskeyDomain(domains, 'com', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'co.uk', undefined))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(['app.github.io'], 'github.io', undefined))).toBe('SecurityError');
  });

  test('rejects an origin that is not an HTTPS origin of a configured domain', () => {
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'https://evil.com'))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'https://example.com'))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'http://signin.example.com'))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'capacitor://localhost'))).toBe('SecurityError');
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'https://signin.example.com.evil.com'))).toBe(
      'SecurityError',
    );
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'https://evil.com@signin.example.com'))).toBe(
      'SecurityError',
    );
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'https://signin.example.com:8443'))).toBe(
      'SecurityError',
    );
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'https://signin.example.com/path'))).toBe(
      'SecurityError',
    );
    expect(code(() => resolvePasskeyDomain(domains, 'example.com', 'not a url'))).toBe('SecurityError');
  });

  test('rejects an rpId that is not a suffix of the request origin host', () => {
    expect(code(() => resolvePasskeyDomain(domains, 'shop.example.co.uk', 'https://signin.example.com'))).toBe(
      'SecurityError',
    );
    expect(code(() => resolvePasskeyDomain(domains, 'co.uk', 'https://shop.example.co.uk'))).toBe('SecurityError');
    expect(resolvePasskeyDomain(domains, 'example.co.uk', 'https://shop.example.co.uk').rpId).toBe('example.co.uk');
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
