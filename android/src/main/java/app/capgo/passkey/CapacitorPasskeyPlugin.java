package app.capgo.passkey;

import android.app.Activity;
import android.os.Build;
import androidx.core.content.ContextCompat;
import androidx.credentials.CreateCredentialResponse;
import androidx.credentials.CreatePublicKeyCredentialRequest;
import androidx.credentials.CreatePublicKeyCredentialResponse;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.GetPublicKeyCredentialOption;
import androidx.credentials.PublicKeyCredential;
import androidx.credentials.exceptions.CreateCredentialException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginConfig;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "CapacitorPasskey")
public class CapacitorPasskeyPlugin extends Plugin {

    private final CapacitorPasskey implementation = new CapacitorPasskey();
    private CredentialManager credentialManager;

    @Override
    public void load() {
        super.load();
        try {
            credentialManager = CredentialManager.create(getContext());
        } catch (Exception exception) {
            credentialManager = null;
        }
    }

    @PluginMethod
    public void createCredential(final PluginCall call) {
        if (!isCredentialManagerAvailable(call)) {
            return;
        }

        final String requestJson = call.getString("requestJson");
        if (requestJson == null || requestJson.isBlank()) {
            rejectDom(call, "DataError", "requestJson is required.", null);
            return;
        }

        try {
            implementation.validateCreationRequestJson(requestJson);
        } catch (Exception exception) {
            rejectDom(call, "SyntaxError", "Invalid passkey registration request JSON.", exception);
            return;
        }

        final String creationJson = enforceConfiguredDomains(call, requestJson, true);
        if (creationJson == null) {
            return;
        }

        final CreatePublicKeyCredentialRequest request;
        try {
            request = new CreatePublicKeyCredentialRequest(creationJson);
        } catch (Exception exception) {
            rejectDom(call, "SyntaxError", "Could not create the native registration request.", exception);
            return;
        }

        bridge.executeOnMainThread(() -> {
            Activity activity = getActivity();
            if (activity == null) {
                rejectDom(call, "NotAllowedError", "Activity not available.", null);
                return;
            }

            credentialManager.createCredentialAsync(
                activity,
                request,
                null,
                ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<CreateCredentialResponse, CreateCredentialException>() {
                    @Override
                    public void onResult(CreateCredentialResponse response) {
                        if (!(response instanceof CreatePublicKeyCredentialResponse)) {
                            rejectDom(call, "UnknownError", "Unexpected native registration response.", null);
                            return;
                        }

                        resolveJson(call, ((CreatePublicKeyCredentialResponse) response).getRegistrationResponseJson());
                    }

                    @Override
                    public void onError(CreateCredentialException exception) {
                        rejectCreateException(call, exception);
                    }
                }
            );
        });
    }

    @PluginMethod
    public void getCredential(final PluginCall call) {
        if (!isCredentialManagerAvailable(call)) {
            return;
        }

        final String requestJson = call.getString("requestJson");
        if (requestJson == null || requestJson.isBlank()) {
            rejectDom(call, "DataError", "requestJson is required.", null);
            return;
        }

        try {
            implementation.validateAssertionRequestJson(requestJson);
        } catch (Exception exception) {
            rejectDom(call, "SyntaxError", "Invalid passkey authentication request JSON.", exception);
            return;
        }

        final String assertionJson = enforceConfiguredDomains(call, requestJson, false);
        if (assertionJson == null) {
            return;
        }

        final boolean preferImmediatelyAvailableCredentials = Boolean.TRUE.equals(call.getBoolean("preferImmediatelyAvailableCredentials"));
        final GetCredentialRequest request;
        try {
            request = new GetCredentialRequest.Builder()
                .addCredentialOption(new GetPublicKeyCredentialOption(assertionJson))
                .setPreferImmediatelyAvailableCredentials(preferImmediatelyAvailableCredentials)
                .build();
        } catch (Exception exception) {
            rejectDom(call, "SyntaxError", "Could not create the native authentication request.", exception);
            return;
        }

        bridge.executeOnMainThread(() -> {
            Activity activity = getActivity();
            if (activity == null) {
                rejectDom(call, "NotAllowedError", "Activity not available.", null);
                return;
            }

            credentialManager.getCredentialAsync(
                activity,
                request,
                null,
                ContextCompat.getMainExecutor(getContext()),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(GetCredentialResponse response) {
                        Credential credential = response.getCredential();
                        if (!(credential instanceof PublicKeyCredential)) {
                            rejectDom(call, "UnknownError", "Unexpected native authentication response.", null);
                            return;
                        }

                        resolveJson(call, ((PublicKeyCredential) credential).getAuthenticationResponseJson());
                    }

                    @Override
                    public void onError(GetCredentialException exception) {
                        rejectGetException(call, exception);
                    }
                }
            );
        });
    }

    @PluginMethod
    public void getConfiguration(final PluginCall call) {
        PluginConfig config = getConfig();
        JSObject result = new JSObject();
        String origin = normalizeOrigin(config.getString("origin"));
        result.put("autoShim", config.getBoolean("autoShim", true));
        result.put("domains", normalizeDomains(config.getArray("domains"), origin));
        result.put("origin", origin);
        result.put("platform", "android");
        call.resolve(result);
    }

    @PluginMethod
    public void isSupported(final PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", credentialManager != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P);
        result.put("conditionalMediation", false);
        result.put("platform", "android");
        call.resolve(result);
    }

    @PluginMethod
    public void getPluginVersion(final PluginCall call) {
        JSObject result = new JSObject();
        result.put("version", implementation.getPluginVersion());
        call.resolve(result);
    }

    /**
     * Rejects requests whose origin or relying party id are outside the configured domains.
     * Returns the request JSON to send to Credential Manager, or null after rejecting the call.
     */
    private String enforceConfiguredDomains(PluginCall call, String requestJson, boolean registration) {
        try {
            JSONObject json = new JSONObject(requestJson);
            JSONObject holder = registration ? json.optJSONObject("rp") : json;
            String key = registration ? "id" : "rpId";
            String rpId = holder != null && !holder.isNull(key) ? holder.optString(key, null) : null;

            PluginConfig config = getConfig();
            String origin = normalizeOrigin(config.getString("origin"));
            ArrayList<String> domains = normalizeDomains(config.getArray("domains"), origin);

            PasskeyDomainPolicy.Resolved resolved = PasskeyDomainPolicy.resolve(domains, rpId, call.getString("origin"));
            if (!resolved.rpId.equals(rpId)) {
                if (registration) {
                    if (holder == null) {
                        holder = new JSONObject();
                        json.put("rp", holder);
                    }
                    holder.put(key, resolved.rpId);
                } else {
                    json.put(key, resolved.rpId);
                }
                return json.toString();
            }

            return requestJson;
        } catch (PasskeyDomainPolicy.PolicyException exception) {
            rejectDom(call, exception.code, exception.getMessage(), exception);
        } catch (JSONException exception) {
            rejectDom(call, "SyntaxError", "Invalid passkey request JSON.", exception);
        }

        return null;
    }

    private boolean isCredentialManagerAvailable(PluginCall call) {
        if (credentialManager == null) {
            rejectDom(call, "NotSupportedError", "Credential Manager is not available on this device.", null);
            return false;
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) {
            rejectDom(call, "NotSupportedError", "Passkeys require Android API level 28 or higher.", null);
            return false;
        }

        return true;
    }

    private void resolveJson(PluginCall call, String json) {
        try {
            call.resolve(JSObject.fromJSONObject(new JSONObject(json)));
        } catch (JSONException exception) {
            rejectDom(call, "UnknownError", "Native passkey response was not valid JSON.", exception);
        }
    }

    private void rejectCreateException(PluginCall call, CreateCredentialException exception) {
        rejectDom(
            call,
            CapacitorPasskey.errorNameForCreateException(exception),
            CapacitorPasskey.errorMessageForCreateException(exception),
            exception
        );
    }

    private void rejectGetException(PluginCall call, GetCredentialException exception) {
        String name = CapacitorPasskey.errorNameForGetException(exception);
        rejectDom(call, name, CapacitorPasskey.errorMessageForGetException(exception), exception);
    }

    private void rejectDom(PluginCall call, String name, String message, Exception exception) {
        JSObject data = new JSObject();
        data.put("name", name);
        call.reject(message, name, exception, data);
    }

    private ArrayList<String> normalizeDomains(String[] configuredDomains, String origin) {
        LinkedHashSet<String> domains = new LinkedHashSet<>();
        if (configuredDomains != null) {
            for (String value : configuredDomains) {
                String normalized = normalizeDomain(value);
                if (normalized != null) {
                    domains.add(normalized);
                }
            }
        }

        String originDomain = normalizeDomain(origin);
        if (originDomain != null) {
            domains.add(originDomain);
        }

        return new ArrayList<>(domains);
    }

    private String normalizeOrigin(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private String normalizeDomain(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }

        try {
            URI uri = new URI(value);
            if (uri.getHost() != null && !uri.getHost().isBlank()) {
                return uri.getHost();
            }
        } catch (URISyntaxException ignored) {}

        return value;
    }
}
