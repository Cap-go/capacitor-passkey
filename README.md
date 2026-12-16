# @capgo/capacitor-passkey

Add passkeys to your Capacitor app without rewriting your web login: the plugin can shim `navigator.credentials` and forward calls to the native passkey APIs on iOS and Android.

<a href="https://capgo.app/?ref=plugin_passkey"><img src="https://capgo.app/readme-banner.svg?repo=Cap-go/capacitor-passkey" alt="Capgo - Build Capacitor apps with AI, ship updates instantly" /></a>

<div align="center">
  <p><b>Capgo</b>: push fixes to your Capacitor users in minutes, build signed iOS and Android apps without a Mac, and roll back in one click.</p>
  <h2><a href="https://capgo.app/register/?ref=plugin_passkey">➡️ Get started for free</a></h2>
  <p>14-day unlimited free trial. No credit card required</p>
</div>

> 🤖 **Building with an AI coding agent?** Install [Capgo skills](https://capgo.app/skills/?ref=plugin_passkey) so Claude Code, Codex, Cursor, Copilot, or Gemini CLI know how to install and use `@capgo/capacitor-passkey` in your Capacitor app: `npx skills add Cap-go/capgo-skills`. Then ask your agent: *"Add @capgo/capacitor-passkey to my Capacitor app and wire it up."* [Agent setup guides](https://capgo.app/agents/?ref=plugin_passkey) · [Hosted MCP](https://capgo.app/docs/ai/mcp/?ref=plugin_passkey)

<p align="center">
  <img src="https://raw.githubusercontent.com/Cap-go/capacitor-passkey/main/assets/github-social-preview.png" alt="@capgo/capacitor-passkey for Capacitor apps" width="300" />
</p>

## Built and maintained with AI

We build, improve and fix our plugins with heavy use of AI, so issues usually get fixed in under a day and pull requests get feedback the same day. A human still reviews, tests and merges 50+ pull requests daily.

- Most plugin issues get a fix pull request the same day, often within a couple of hours, and are usually resolved in one to two days.
- Every pull request goes through our AI review system, usually within minutes.
- Our AI pre-checks tests, code review, conventions and security, then a human reviews, tests and merges.
- A human, Martin, reviews, tests and merges 50+ pull requests every day.
- In the last 90 days, 95% of plugin issues were resolved.

[Learn more about how we build with AI](https://capgo.app/docs/plugins/ai-engineering/)

## Key features

- **WebAuthn shim**: `autoShimWebAuthn()` patches `navigator.credentials.create` and `get` for `publicKey` requests.
- **Direct API**: `createCredential()` and `getCredential()` take JSON-safe WebAuthn options from your backend.
- **Native APIs**: AuthenticationServices on iOS and Credential Manager on Android.
- **Project setup**: can configure the generated iOS and Android projects during `cap sync`.
- **Support check**: `isSupported()` and `getConfiguration()`.
- **Platforms**: iOS, Android and Web. On web, the plugin uses the browser WebAuthn API.

## Why this plugin

Most Capacitor apps already have browser-oriented passkey code based on:

```ts
await navigator.credentials.create({ publicKey: registrationOptions });
await navigator.credentials.get({ publicKey: requestOptions });
```

This plugin keeps that shape in a Capacitor app:

- It can auto-patch `navigator.credentials.create/get` for `publicKey` requests.
- It forwards the call to native passkey APIs on iOS and Android.
- It returns browser-like credential objects so existing code can keep working.
- It can auto-configure the generated iOS and Android host projects during `cap sync/update`.
- It also exposes direct JSON-safe methods when your backend already returns WebAuthn JSON.

What it does not do:

- It does not generate backend challenges for you.
- It does not remove the need for your website to host `apple-app-site-association` and `assetlinks.json`.
- It does not make Android native passkeys report your website's HTTPS origin to the server. On Android, normal apps use the app origin (`android:apk-key-hash:...`).

## Documentation

The most complete doc is available here: https://capgo.app/docs/plugins/passkey/

## Compatibility

| Plugin version | Capacitor compatibility | Maintained |
| -------------- | ----------------------- | ---------- |
| v9.\*.\* | v9.\*.\* | ✅ |
| v8.\*.\* | v8.\*.\* | On demand |
| v7.\*.\*       | v7.\*.\*                | On demand   |
| v6.\*.\*       | v6.\*.\*                | ❌          |
| v5.\*.\*       | v5.\*.\*                | ❌          |

> **Note:** The major version of this plugin follows the major version of Capacitor. Use the version that matches your Capacitor installation.

## Migrating from v8 to v9

v9 of `@capgo/capacitor-passkey` targets Capacitor 9. Update Capacitor and this plugin together, then sync the native projects:

```bash
npm install @capacitor/core@^9.0.0 @capacitor/cli@^9.0.0 @capacitor/ios@^9.0.0 @capacitor/android@^9.0.0 @capgo/capacitor-passkey@^9.0.0
npx cap sync
```

Capacitor 9 needs Node.js 24+, iOS 16+ (Xcode 27) and Android minSdk 26 / compileSdk 37. Follow the official [Capacitor 9 update guide](https://capacitorjs.com/docs/updating/9-0) for the app side changes.

No plugin API was removed: the JavaScript API of v9 is the same as v8.

## Install

You can use our AI-Assisted Setup to install the plugin. Add the Capgo skills to your AI tool using the following command:

```bash
npx skills add https://github.com/cap-go/capacitor-skills --skill capacitor-plugins
```

Then use the following prompt:

```text
Use the `capacitor-plugins` skill from `cap-go/capacitor-skills` to install the `@capgo/capacitor-passkey` plugin in my project.
```

If you prefer Manual Setup, install the plugin by running the following commands and follow the platform-specific instructions below:

```bash
bun add @capgo/capacitor-passkey
```

## Browser-Like Setup

1. Configure the plugin once in `capacitor.config.ts` or `capacitor.config.json`.
2. Import the plugin from the standard package entrypoint.
3. Call `CapacitorPasskey.autoShimWebAuthn()` once during app bootstrap.
4. Keep your existing browser `navigator.credentials.create/get` code unchanged.

### 1. Configure `capacitor.config.*`

```ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.capgo.passkey.example',
  appName: 'My App',
  webDir: 'dist',
  plugins: {
    CapacitorPasskey: {
      origin: 'https://signin.example.com',
      autoShim: true,
      domains: [
        'signin.example.com',
      ],
    },
  },
};

export default config;
```

Config keys:

- `origin`: the primary HTTPS relying-party origin for the app.
- `domains`: optional extra relying-party hostnames to wire natively during `cap sync/update`.
- `autoShim`: defaults to `true`. This only controls the native `cap sync/update` auto-configuration hook.

Domain rules for every `createCredential` and `getCredential` call (shim or direct API):

- At least one domain must be configured through `origin` or `domains`. Without one, requests are rejected.
- iOS and Android: the relying party id (`rp.id` or `rpId`) must be one of the configured domains. If your relying party id is a parent domain such as `example.com` while the app signs in on `signin.example.com`, list both in `domains`.
- iOS and Android: a per-call `origin` must be `https://<configured domain>` with no port, path or credentials, and its host must be the relying party id or a subdomain of it. When it is omitted, the origin is `https://<relying party id>`.
- Internationalized domains must be written in their punycode form (`xn--...`).
- Web: the browser keeps applying its own WebAuthn rules. The plugin only checks that the origin is the page's HTTPS origin and that the relying party id is the page host or a parent domain of it. When both the relying party id and the origin are omitted, the page origin is used.
- An `origin` passed to `autoShimWebAuthn` must already be one of the configured domains. It does not add a domain.
- Requests that do not match are rejected with a `SecurityError` error and nothing is shown to the user.

Then sync native projects:

```bash
bunx cap sync
```

During `cap sync` / `cap update`, the plugin automatically patches the generated host app:

- iOS: updates the entitlements file and wires `CODE_SIGN_ENTITLEMENTS` if needed.
- Android: injects `asset_statements` metadata and writes a generated string resource.

You do not need to manually edit the host project files every time.

### 2. Install The Shim During Bootstrap

```ts
import { CapacitorPasskey } from '@capgo/capacitor-passkey';

await CapacitorPasskey.autoShimWebAuthn();
```

That call reads `plugins.CapacitorPasskey` from the native Capacitor config and installs the WebAuthn shim explicitly.

### 3. Keep Existing WebAuthn Calls

After that bootstrap call, your browser-style code can stay the same:

```ts
const registration = await navigator.credentials.create({
  publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rp: {
      id: 'signin.example.com',
      name: 'Example Inc',
    },
    user: {
      id: crypto.getRandomValues(new Uint8Array(32)),
      name: 'ada@example.com',
      displayName: 'Ada Lovelace',
    },
    pubKeyCredParams: [
      { type: 'public-key', alg: -7 },
      { type: 'public-key', alg: -257 },
    ],
  },
});

const authentication = await navigator.credentials.get({
  publicKey: {
    challenge: crypto.getRandomValues(new Uint8Array(32)),
    rpId: 'signin.example.com',
  },
});
```

## What The Hook Configures

The plugin hook only patches the native host app files that Capacitor generates.

- It does not touch your app source code.
- It does not require you to permanently hand-edit Xcode or Android project files.
- It does not publish or generate the website association files for you.

### Direct JSON-safe API

If your backend already returns `PublicKeyCredentialCreationOptionsJSON` or `PublicKeyCredentialRequestOptionsJSON`, you can call the plugin directly:

```ts
import { CapacitorPasskey } from '@capgo/capacitor-passkey';

const registration = await CapacitorPasskey.createCredential({
  origin: 'https://signin.example.com',
  publicKey: registrationOptionsFromBackend,
});

const authentication = await CapacitorPasskey.getCredential({
  origin: 'https://signin.example.com',
  publicKey: requestOptionsFromBackend,
});
```

## Website Files You Still Need

Passkeys only work when your app is associated with the same relying-party domain as your website.

### iOS Website Association File

Host an `apple-app-site-association` file on your relying-party domain:

```text
https://signin.example.com/.well-known/apple-app-site-association
```

Example:

```json
{
  "webcredentials": {
    "apps": [
      "ABCDE12345.app.capgo.passkey.example"
    ]
  }
}
```

Notes:

- The file must be served with HTTP `200`.
- Do not add a `.json` extension.
- The `webcredentials` domain must match the relying-party id you use for passkeys.
- The plugin hook writes the associated domains entitlement for you during `cap sync/update`.
- On iOS 17.4 and newer, the plugin uses the browser-style client-data API so the configured HTTPS origin is reflected in `clientDataJSON`.

### Android Website Association File

Host a Digital Asset Links file at:

```text
https://signin.example.com/.well-known/assetlinks.json
```

Example:

```json
[
  {
    "relation": [
      "delegate_permission/common.handle_all_urls",
      "delegate_permission/common.get_login_creds"
    ],
    "target": {
      "namespace": "android_app",
      "package_name": "app.capgo.passkey.example",
      "sha256_cert_fingerprints": [
        "AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99"
      ]
    }
  }
]
```

- Use the same domain as your relying-party id.
- Include every signing certificate fingerprint you need, including debug builds if you test them.
- The plugin hook writes the `asset_statements` metadata and generated string resource for you during `cap sync/update`.
- Your website still needs to serve the actual `assetlinks.json` file.

## Backend Notes

This plugin preserves the front-end WebAuthn API shape, but native platforms are not identical to a browser backend contract.

- iOS 17.4+ can encode the HTTPS origin you configure for the shim or direct API.
- Android Credential Manager does **not** act like a privileged browser app. The native response origin is tied to the Android app signature (`android:apk-key-hash:...`), not automatically to your website.
- With Digital Asset Links configured, Android can still use the same relying party and passkeys as your website. The part that differs is the literal `clientDataJSON.origin` string.
- If your server strictly validates `clientDataJSON.origin`, allow the Android app origin alongside your web origin.
- Your backend still needs the normal WebAuthn challenge lifecycle and signature verification.

## Web Behavior

- On the web, the plugin forwards to the real browser WebAuthn API.
- On native Capacitor, the shim returns browser-like credential objects backed by native APIs.
- Call `CapacitorPasskey.autoShimWebAuthn()` once during bootstrap before using browser-style WebAuthn calls.
- Conditional mediation currently returns `false`.

## Example App

The `example-app/` folder demonstrates the auto-shim flow:

- `example-app/capacitor.config.json` configures the plugin.
- `example-app/src/main.js` imports `CapacitorPasskey` from `@capgo/capacitor-passkey`.
- `example-app/src/main.js` calls `CapacitorPasskey.autoShimWebAuthn()` during bootstrap.
- The actual registration and authentication still go through `navigator.credentials.create/get`.

<!-- capgo-related-plugins:start -->
## Related Capgo Plugins

### Related & complementary Capgo plugins

- [`@capgo/capacitor-social-login`](https://github.com/Cap-go/capacitor-social-login) ([docs](https://capgo.app/docs/plugins/social-login/)) — Passwordless WebAuthn / Passkey registration and authentication with WebAuthn shim. Complements `capacitor-social-login` and `capacitor-oauth` for passwordless sign-in.
- [`@capgo/capacitor-oauth`](https://github.com/Cap-go/capacitor-oauth) ([docs](https://capgo.app/docs/plugins/oauth/)) — Combine OIDC/OAuth 2.0 (`capacitor-oauth`) with passwordless WebAuthn Passkeys (`capacitor-passkey`).

<!-- capgo-related-plugins:end -->

## API

<docgen-index>

* [`shimWebAuthn(...)`](#shimwebauthn)
* [`getConfiguration()`](#getconfiguration)
* [`autoShimWebAuthn(...)`](#autoshimwebauthn)
* [`createCredential(...)`](#createcredential)
* [`getCredential(...)`](#getcredential)
* [`isSupported()`](#issupported)
* [`getPluginVersion()`](#getpluginversion)
* [Interfaces](#interfaces)
* [Type Aliases](#type-aliases)

</docgen-index>

<docgen-api>
<!--Update the source file JSDoc comments and rerun docgen to update the docs below-->

Capacitor Passkey plugin.

Use `autoShimWebAuthn()` to keep existing `navigator.credentials.create/get`
code working inside a Capacitor app.

### shimWebAuthn(...)

```typescript
shimWebAuthn(options?: ShimWebAuthnOptions | undefined) => void
```

Install a browser-style WebAuthn shim on top of the native plugin.

The shim patches `navigator.credentials.create/get` for `publicKey`
requests and returns browser-like credential objects.

Use this when you want to override the auto-loaded config manually.

| Param         | Type                                                                |
| ------------- | ------------------------------------------------------------------- |
| **`options`** | <code><a href="#shimwebauthnoptions">ShimWebAuthnOptions</a></code> |

**Since:** 1.0.0

--------------------


### getConfiguration()

```typescript
getConfiguration() => Promise<PasskeyRuntimeConfiguration>
```

Load plugin configuration from the host Capacitor app.

This reads `plugins.CapacitorPasskey` from `capacitor.config.*`.

**Returns:** <code>Promise&lt;<a href="#passkeyruntimeconfiguration">PasskeyRuntimeConfiguration</a>&gt;</code>

**Since:** 1.1.0

--------------------


### autoShimWebAuthn(...)

```typescript
autoShimWebAuthn(options?: ShimWebAuthnOptions | undefined) => Promise<PasskeyRuntimeConfiguration>
```

Install the browser-style shim using host app configuration.

This is the easiest way to keep existing browser WebAuthn code working:
configure the plugin in `capacitor.config.*`, then call this once during
app bootstrap.

| Param         | Type                                                                |
| ------------- | ------------------------------------------------------------------- |
| **`options`** | <code><a href="#shimwebauthnoptions">ShimWebAuthnOptions</a></code> |

**Returns:** <code>Promise&lt;<a href="#passkeyruntimeconfiguration">PasskeyRuntimeConfiguration</a>&gt;</code>

**Since:** 1.1.0

--------------------


### createCredential(...)

```typescript
createCredential(options: CreateCredentialOptions) => Promise<PasskeyRegistrationCredential>
```

Register a passkey from a JSON-safe WebAuthn request.

This method is useful when your backend already returns the
`PublicKeyCredentialCreationOptionsJSON` form.

| Param         | Type                                                                        |
| ------------- | --------------------------------------------------------------------------- |
| **`options`** | <code><a href="#createcredentialoptions">CreateCredentialOptions</a></code> |

**Returns:** <code>Promise&lt;<a href="#passkeyregistrationcredential">PasskeyRegistrationCredential</a>&gt;</code>

**Since:** 1.0.0

--------------------


### getCredential(...)

```typescript
getCredential(options: GetCredentialOptions) => Promise<PasskeyAuthenticationCredential>
```

Authenticate with an existing passkey from a JSON-safe WebAuthn request.

This method is useful when your backend already returns the
`PublicKeyCredentialRequestOptionsJSON` form.

| Param         | Type                                                                  |
| ------------- | --------------------------------------------------------------------- |
| **`options`** | <code><a href="#getcredentialoptions">GetCredentialOptions</a></code> |

**Returns:** <code>Promise&lt;<a href="#passkeyauthenticationcredential">PasskeyAuthenticationCredential</a>&gt;</code>

**Since:** 1.0.0

--------------------


### isSupported()

```typescript
isSupported() => Promise<PasskeySupportResult>
```

Report whether passkeys are available in the current runtime.

**Returns:** <code>Promise&lt;<a href="#passkeysupportresult">PasskeySupportResult</a>&gt;</code>

**Since:** 1.0.0

--------------------


### getPluginVersion()

```typescript
getPluginVersion() => Promise<PluginVersionResult>
```

Returns the current platform implementation version marker.

**Returns:** <code>Promise&lt;<a href="#pluginversionresult">PluginVersionResult</a>&gt;</code>

**Since:** 1.0.0

--------------------


### Interfaces


#### ShimWebAuthnOptions

Options used when installing the browser-style shim.

| Prop         | Type                 | Description                                                                                                                                                                                                                                                                                                                                |
| ------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`origin`** | <code>string</code>  | Optional HTTPS origin to encode into iOS 17.4+ clientDataJSON. Use this when your Capacitor app runs from `capacitor://localhost` but your relying party expects `https://signin.example.com`. The origin must be the HTTPS origin of one of the configured `domains`. Requests with any other origin are rejected with a `SecurityError`. |
| **`force`**  | <code>boolean</code> | Force the shim even if the runtime already exposes `navigator.credentials`. Defaults to `false`.                                                                                                                                                                                                                                           |


#### PasskeyRuntimeConfiguration

Runtime configuration loaded from the host app's Capacitor config.

This is the shape returned by `getConfiguration()`.

| Prop           | Type                                     | Description                                                                                                                                              |
| -------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`autoShim`** | <code>boolean</code>                     | Whether the native `cap sync/update` hook should wire host projects automatically. Defaults to `true`.                                                   |
| **`origin`**   | <code>string</code>                      | Optional HTTPS origin used by the config-driven shim install. On iOS 17.4+ this origin is encoded into `clientDataJSON`.                                 |
| **`domains`**  | <code>string[]</code>                    | Domains associated with the app for passkey usage. These come from `domains` in Capacitor config plus the hostname derived from `origin` when available. |
| **`platform`** | <code>'ios' \| 'android' \| 'web'</code> | Current runtime platform.                                                                                                                                |


#### PasskeyRegistrationCredential

JSON-safe registration credential returned by the plugin.

| Prop                          | Type                                                                                                                | Description                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **`id`**                      | <code>string</code>                                                                                                 | Base64url-encoded credential identifier.                    |
| **`rawId`**                   | <code>string</code>                                                                                                 | Base64url-encoded raw credential identifier.                |
| **`type`**                    | <code><a href="#passkeycredentialtype">PasskeyCredentialType</a></code>                                             | Credential type. Always `public-key`.                       |
| **`authenticatorAttachment`** | <code><a href="#passkeyauthenticatorattachment">PasskeyAuthenticatorAttachment</a></code>                           | Optional authenticator attachment reported by the platform. |
| **`clientExtensionResults`**  | <code><a href="#record">Record</a>&lt;string, unknown&gt;</code>                                                    | Client extension results returned by the platform.          |
| **`response`**                | <code><a href="#passkeyauthenticatorattestationresponsejson">PasskeyAuthenticatorAttestationResponseJSON</a></code> | Registration response payload.                              |


#### PasskeyAuthenticatorAttestationResponseJSON

JSON-safe attestation response payload.

All binary fields are base64url encoded.

| Prop                     | Type                  | Description                                                          |
| ------------------------ | --------------------- | -------------------------------------------------------------------- |
| **`clientDataJSON`**     | <code>string</code>   | Base64url-encoded clientDataJSON.                                    |
| **`attestationObject`**  | <code>string</code>   | Base64url-encoded attestation object.                                |
| **`publicKey`**          | <code>string</code>   | Optional base64url-encoded public key when provided by the platform. |
| **`publicKeyAlgorithm`** | <code>number</code>   | Optional public key algorithm when provided by the platform.         |
| **`transports`**         | <code>string[]</code> | Optional transport list when provided by the platform.               |
| **`authenticatorData`**  | <code>string</code>   | Optional base64url-encoded authenticator data.                       |


#### CreateCredentialOptions

Direct registration request for the plugin transport.

| Prop            | Type                                                                                                                    | Description                                                                                                                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`publicKey`** | <code><a href="#passkeypublickeycredentialcreationoptionsjson">PasskeyPublicKeyCredentialCreationOptionsJSON</a></code> | JSON-safe registration request.                                                                                                                                                                                 |
| **`origin`**    | <code>string</code>                                                                                                     | Optional HTTPS origin to use for iOS 17.4+ browser-style clientDataJSON. Must be the HTTPS origin of a configured domain. When omitted, it is derived from the relying party id (on web, from the page origin). |


#### PasskeyPublicKeyCredentialCreationOptionsJSON

JSON-safe registration request options.

All binary fields must be base64url encoded.

| Prop                         | Type                                                                                    | Description                                                                |
| ---------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **`challenge`**              | <code>string</code>                                                                     | Base64url-encoded challenge.                                               |
| **`rp`**                     | <code><a href="#passkeyrelyingparty">PasskeyRelyingParty</a></code>                     | Relying party information.                                                 |
| **`user`**                   | <code><a href="#passkeyuserentity">PasskeyUserEntity</a></code>                         | User information.                                                          |
| **`pubKeyCredParams`**       | <code>PasskeyCredentialParameter[]</code>                                               | Supported credential algorithms.                                           |
| **`timeout`**                | <code>number</code>                                                                     | Optional timeout hint in milliseconds.                                     |
| **`excludeCredentials`**     | <code>PasskeyCredentialDescriptor[]</code>                                              | Optional credentials that must be excluded during registration.            |
| **`authenticatorSelection`** | <code><a href="#passkeyauthenticatorselection">PasskeyAuthenticatorSelection</a></code> | Optional authenticator preferences.                                        |
| **`attestation`**            | <code><a href="#passkeyattestation">PasskeyAttestation</a></code>                       | Optional attestation preference.                                           |
| **`hints`**                  | <code>string[]</code>                                                                   | Optional hints copied from the JSON form used by modern WebAuthn toolkits. |
| **`extensions`**             | <code><a href="#record">Record</a>&lt;string, unknown&gt;</code>                        | Optional extensions copied as-is into the request JSON.                    |


#### PasskeyRelyingParty

JSON-safe relying party information.

| Prop       | Type                | Description                                                                                                                                                                                                                                                                 |
| ---------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`id`**   | <code>string</code> | Relying party identifier. If omitted, the shim derives it from the configured origin when possible. On iOS and Android it must be one of the configured domains (on web, the page host or a parent domain of it), otherwise the request is rejected with a `SecurityError`. |
| **`name`** | <code>string</code> | Human-readable relying party name.                                                                                                                                                                                                                                          |


#### PasskeyUserEntity

JSON-safe WebAuthn user entity.

Binary identifiers must be base64url encoded.

| Prop              | Type                | Description                                       |
| ----------------- | ------------------- | ------------------------------------------------- |
| **`id`**          | <code>string</code> | Base64url-encoded user handle.                    |
| **`name`**        | <code>string</code> | User name shown by the authenticator.             |
| **`displayName`** | <code>string</code> | Optional display name shown by the authenticator. |


#### PasskeyCredentialParameter

JSON-safe credential parameter entry.

| Prop       | Type                                                                    | Description                                      |
| ---------- | ----------------------------------------------------------------------- | ------------------------------------------------ |
| **`type`** | <code><a href="#passkeycredentialtype">PasskeyCredentialType</a></code> | Credential type. Only `public-key` is supported. |
| **`alg`**  | <code>number</code>                                                     | COSE algorithm identifier.                       |


#### PasskeyCredentialDescriptor

JSON-safe representation of a public key credential descriptor.

Binary identifiers must be base64url encoded.

| Prop             | Type                                                                    | Description                                      |
| ---------------- | ----------------------------------------------------------------------- | ------------------------------------------------ |
| **`id`**         | <code>string</code>                                                     | Base64url-encoded credential identifier.         |
| **`type`**       | <code><a href="#passkeycredentialtype">PasskeyCredentialType</a></code> | Credential type. Only `public-key` is supported. |
| **`transports`** | <code>string[]</code>                                                   | Optional transport hints copied from WebAuthn.   |


#### PasskeyAuthenticatorSelection

JSON-safe authenticator selection options.

| Prop                          | Type                                                                                      | Description                             |
| ----------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------- |
| **`authenticatorAttachment`** | <code><a href="#passkeyauthenticatorattachment">PasskeyAuthenticatorAttachment</a></code> | Optional authenticator attachment hint. |
| **`residentKey`**             | <code><a href="#passkeyresidentkey">PasskeyResidentKey</a></code>                         | Optional resident key preference.       |
| **`requireResidentKey`**      | <code>boolean</code>                                                                      | Legacy resident key requirement flag.   |
| **`userVerification`**        | <code><a href="#passkeyuserverification">PasskeyUserVerification</a></code>               | Optional user verification preference.  |


#### PasskeyAuthenticationCredential

JSON-safe authentication credential returned by the plugin.

| Prop                          | Type                                                                                                            | Description                                                 |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **`id`**                      | <code>string</code>                                                                                             | Base64url-encoded credential identifier.                    |
| **`rawId`**                   | <code>string</code>                                                                                             | Base64url-encoded raw credential identifier.                |
| **`type`**                    | <code><a href="#passkeycredentialtype">PasskeyCredentialType</a></code>                                         | Credential type. Always `public-key`.                       |
| **`authenticatorAttachment`** | <code><a href="#passkeyauthenticatorattachment">PasskeyAuthenticatorAttachment</a></code>                       | Optional authenticator attachment reported by the platform. |
| **`clientExtensionResults`**  | <code><a href="#record">Record</a>&lt;string, unknown&gt;</code>                                                | Client extension results returned by the platform.          |
| **`response`**                | <code><a href="#passkeyauthenticatorassertionresponsejson">PasskeyAuthenticatorAssertionResponseJSON</a></code> | Assertion response payload.                                 |


#### PasskeyAuthenticatorAssertionResponseJSON

JSON-safe assertion response payload.

All binary fields are base64url encoded.

| Prop                    | Type                        | Description                             |
| ----------------------- | --------------------------- | --------------------------------------- |
| **`clientDataJSON`**    | <code>string</code>         | Base64url-encoded clientDataJSON.       |
| **`authenticatorData`** | <code>string</code>         | Base64url-encoded authenticator data.   |
| **`signature`**         | <code>string</code>         | Base64url-encoded signature.            |
| **`userHandle`**        | <code>string \| null</code> | Optional base64url-encoded user handle. |


#### GetCredentialOptions

Direct authentication request for the plugin transport.

| Prop                                        | Type                                                                                                                  | Description                                                                                                                                                                                                     |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`publicKey`**                             | <code><a href="#passkeypublickeycredentialrequestoptionsjson">PasskeyPublicKeyCredentialRequestOptionsJSON</a></code> | JSON-safe authentication request.                                                                                                                                                                               |
| **`mediation`**                             | <code>string</code>                                                                                                   | Optional mediation hint. `conditional` currently falls back to an explicit prompt.                                                                                                                              |
| **`origin`**                                | <code>string</code>                                                                                                   | Optional HTTPS origin to use for iOS 17.4+ browser-style clientDataJSON. Must be the HTTPS origin of a configured domain. When omitted, it is derived from the relying party id (on web, from the page origin). |
| **`preferImmediatelyAvailableCredentials`** | <code>boolean</code>                                                                                                  | Prefer passkeys stored on the local device, skipping the hybrid/nearby-device picker. Fails with `NotAllowedError` when no local credential exists. Ignored on web.                                             |


#### PasskeyPublicKeyCredentialRequestOptionsJSON

JSON-safe authentication request options.

All binary fields must be base64url encoded.

| Prop                   | Type                                                                        | Description                                                                                                                                                                                                                                                                          |
| ---------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`challenge`**        | <code>string</code>                                                         | Base64url-encoded challenge.                                                                                                                                                                                                                                                         |
| **`timeout`**          | <code>number</code>                                                         | Optional timeout hint in milliseconds.                                                                                                                                                                                                                                               |
| **`rpId`**             | <code>string</code>                                                         | Optional relying party identifier. If omitted, the shim derives it from the configured origin when possible. On iOS and Android it must be one of the configured domains (on web, the page host or a parent domain of it), otherwise the request is rejected with a `SecurityError`. |
| **`allowCredentials`** | <code>PasskeyCredentialDescriptor[]</code>                                  | Optional allow list copied from WebAuthn.                                                                                                                                                                                                                                            |
| **`userVerification`** | <code><a href="#passkeyuserverification">PasskeyUserVerification</a></code> | Optional user verification preference.                                                                                                                                                                                                                                               |
| **`hints`**            | <code>string[]</code>                                                       | Optional hints copied from the JSON form used by modern WebAuthn toolkits.                                                                                                                                                                                                           |
| **`extensions`**       | <code><a href="#record">Record</a>&lt;string, unknown&gt;</code>            | Optional extensions copied as-is into the request JSON.                                                                                                                                                                                                                              |


#### PasskeySupportResult

Passkey support status for the current runtime.

| Prop                       | Type                                     | Description                                            |
| -------------------------- | ---------------------------------------- | ------------------------------------------------------ |
| **`available`**            | <code>boolean</code>                     | Whether passkeys are available on the current runtime. |
| **`conditionalMediation`** | <code>boolean</code>                     | Whether conditional mediation is available.            |
| **`platform`**             | <code>'ios' \| 'android' \| 'web'</code> | Current platform identifier.                           |


#### PluginVersionResult

Plugin version payload.

| Prop          | Type                | Description                                                         |
| ------------- | ------------------- | ------------------------------------------------------------------- |
| **`version`** | <code>string</code> | Version identifier reported by the current platform implementation. |


### Type Aliases


#### PasskeyCredentialType

Supported WebAuthn credential type.

<code>'public-key'</code>


#### PasskeyAuthenticatorAttachment

Supported authenticator attachment values.

<code>'platform' | 'cross-platform'</code>


#### Record

Construct a type with a set of properties K of type T

<code>{ [P in K]: T; }</code>


#### PasskeyResidentKey

Supported resident key preferences.

<code>'discouraged' | 'preferred' | 'required'</code>


#### PasskeyUserVerification

Supported user verification preferences.

<code>'discouraged' | 'preferred' | 'required'</code>


#### PasskeyAttestation

Supported attestation preferences.

<code>'none' | 'indirect' | 'direct' | 'enterprise'</code>

</docgen-api>
