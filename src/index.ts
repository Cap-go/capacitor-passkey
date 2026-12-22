import { registerPlugin } from '@capacitor/core';

import type { CapacitorPasskeyPlugin, PasskeyRuntimeConfiguration, ShimWebAuthnOptions } from './definitions';
import { domainModeForPlatform, fallbackRequestOrigin, resolvePasskeyDomain } from './domain-policy';
import type { NativeCapacitorPasskeyPlugin } from './internal';
import { installWebAuthnShim } from './shim';
import { createNativeRequest } from './webauthn';

const NativeCapacitorPasskey = registerPlugin<NativeCapacitorPasskeyPlugin>('CapacitorPasskey', {
  web: () => import('./web').then((module) => new module.CapacitorPasskeyWeb()),
});

let configurationPromise: Promise<PasskeyRuntimeConfiguration> | undefined;
let cachedConfiguration: PasskeyRuntimeConfiguration | undefined;

function mergeShimOptions(
  configuration: PasskeyRuntimeConfiguration | undefined,
  options: ShimWebAuthnOptions | undefined,
): ShimWebAuthnOptions | undefined {
  const origin = options?.origin ?? configuration?.origin;
  const force = options?.force;

  if (!origin && force === undefined) {
    return undefined;
  }

  return {
    force,
    origin,
  };
}

function mergeRuntimeConfiguration(
  configuration: PasskeyRuntimeConfiguration,
  options: ShimWebAuthnOptions | undefined,
): PasskeyRuntimeConfiguration {
  const origin = options?.origin ?? configuration.origin;

  if (options?.origin) {
    // An origin override must already be a configured domain. It never adds a domain.
    resolvePasskeyDomain(
      configuration.domains,
      undefined,
      options.origin,
      domainModeForPlatform(configuration.platform),
    );
  }

  return {
    ...configuration,
    origin,
  };
}

function currentLocationOrigin(): string | undefined {
  return typeof globalThis.location !== 'undefined' ? globalThis.location.origin : undefined;
}

async function loadConfiguration(): Promise<PasskeyRuntimeConfiguration> {
  try {
    const configuration = await NativeCapacitorPasskey.getConfiguration();
    cachedConfiguration = configuration;
    return configuration;
  } catch (error) {
    configurationPromise = undefined;
    throw error;
  }
}

const CapacitorPasskey: CapacitorPasskeyPlugin = {
  async autoShimWebAuthn(options) {
    const configuration = await CapacitorPasskey.getConfiguration();
    const effectiveConfiguration = mergeRuntimeConfiguration(configuration, options);
    cachedConfiguration = effectiveConfiguration;

    installWebAuthnShim({
      options: mergeShimOptions(effectiveConfiguration, options),
      plugin: CapacitorPasskey,
    });

    return effectiveConfiguration;
  },
  async createCredential(options) {
    const configuration = await CapacitorPasskey.getConfiguration();
    const resolved = resolvePasskeyDomain(
      configuration.domains,
      options.publicKey.rp.id,
      fallbackRequestOrigin(configuration.platform, options.publicKey.rp.id, options.origin, currentLocationOrigin()),
      domainModeForPlatform(configuration.platform),
    );

    return NativeCapacitorPasskey.createCredential(
      createNativeRequest({
        ...options,
        origin: resolved.origin,
        publicKey: { ...options.publicKey, rp: { ...options.publicKey.rp, id: resolved.rpId } },
      }),
    );
  },
  async getConfiguration() {
    if (!configurationPromise) {
      configurationPromise = loadConfiguration();
    }

    return configurationPromise;
  },
  async getCredential(options) {
    const configuration = await CapacitorPasskey.getConfiguration();
    const resolved = resolvePasskeyDomain(
      configuration.domains,
      options.publicKey.rpId,
      fallbackRequestOrigin(configuration.platform, options.publicKey.rpId, options.origin, currentLocationOrigin()),
      domainModeForPlatform(configuration.platform),
    );

    return NativeCapacitorPasskey.getCredential(
      createNativeRequest({
        ...options,
        origin: resolved.origin,
        publicKey: { ...options.publicKey, rpId: resolved.rpId },
      }),
    );
  },
  async getPluginVersion() {
    return NativeCapacitorPasskey.getPluginVersion();
  },
  async isSupported() {
    return NativeCapacitorPasskey.isSupported();
  },
  shimWebAuthn(options) {
    installWebAuthnShim({
      options: mergeShimOptions(cachedConfiguration, options),
      plugin: CapacitorPasskey,
    });
  },
};

export * from './definitions';
export { CapacitorPasskey };
