package app.capgo.passkey;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Domain rules for passkey requests.
 *
 * <ul>
 *   <li>The request origin must be https://&lt;configured domain&gt;.</li>
 *   <li>The relying party id must be that domain or a registrable suffix of it.</li>
 * </ul>
 */
public final class PasskeyDomainPolicy {

    public static final String SECURITY_ERROR = "SecurityError";
    public static final String DATA_ERROR = "DataError";

    private static final Pattern LABEL = Pattern.compile("^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$");
    private static final Pattern NUMERIC = Pattern.compile("^[0-9.]+$");

    private static final Set<String> PUBLIC_SUFFIXES = new HashSet<>(
        Arrays.asList(
            "co.uk",
            "org.uk",
            "ac.uk",
            "gov.uk",
            "me.uk",
            "ltd.uk",
            "plc.uk",
            "net.uk",
            "sch.uk",
            "com.au",
            "net.au",
            "org.au",
            "edu.au",
            "gov.au",
            "co.nz",
            "org.nz",
            "net.nz",
            "co.jp",
            "ne.jp",
            "or.jp",
            "ac.jp",
            "go.jp",
            "com.br",
            "net.br",
            "org.br",
            "gov.br",
            "com.cn",
            "net.cn",
            "org.cn",
            "gov.cn",
            "co.in",
            "net.in",
            "org.in",
            "co.za",
            "com.mx",
            "com.ar",
            "com.tr",
            "com.sg",
            "com.hk",
            "com.tw",
            "co.kr",
            "or.kr",
            "co.id",
            "com.my",
            "com.ph",
            "com.vn",
            "com.ua",
            "co.il",
            "github.io",
            "gitlab.io",
            "herokuapp.com",
            "vercel.app",
            "netlify.app",
            "pages.dev",
            "workers.dev",
            "web.app",
            "firebaseapp.com",
            "appspot.com",
            "cloudfront.net",
            "azurewebsites.net",
            "blogspot.com",
            "s3.amazonaws.com",
            "ngrok.io",
            "ngrok-free.app",
            "myshopify.com"
        )
    );

    private PasskeyDomainPolicy() {}

    public static final class Resolved {

        public final String rpId;
        public final String origin;

        Resolved(String rpId, String origin) {
            this.rpId = rpId;
            this.origin = origin;
        }
    }

    public static final class PolicyException extends Exception {

        public final String code;

        PolicyException(String code, String message) {
            super(message);
            this.code = code;
        }
    }

    public static String normalizeDomain(String value) {
        if (value == null) {
            return null;
        }

        String normalized = value.trim().toLowerCase(Locale.ROOT);
        if (normalized.isEmpty()) {
            return null;
        }

        if (normalized.contains("://")) {
            try {
                String host = new URI(normalized).getHost();
                if (host == null) {
                    return null;
                }
                normalized = host.toLowerCase(Locale.ROOT);
            } catch (URISyntaxException exception) {
                return null;
            }
        }

        if (normalized.endsWith(".")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }

        return normalized.isEmpty() ? null : normalized;
    }

    private static boolean isValidHostname(String value) {
        if (value.length() > 253 || NUMERIC.matcher(value).matches() || value.contains(":")) {
            return false;
        }

        for (String label : value.split("\\.", -1)) {
            if (!LABEL.matcher(label).matches()) {
                return false;
            }
        }

        return true;
    }

    private static boolean isPublicSuffix(String value) {
        return PUBLIC_SUFFIXES.contains(value) || (!value.contains(".") && !value.equals("localhost"));
    }

    private static boolean isAllowedRpIdForHost(String rpId, String host) {
        if (rpId.equals(host)) {
            return !PUBLIC_SUFFIXES.contains(rpId) && (rpId.contains(".") || rpId.equals("localhost"));
        }

        return host.endsWith("." + rpId) && !isPublicSuffix(rpId);
    }

    private static String originHost(String origin) {
        URI uri;
        try {
            uri = new URI(origin);
        } catch (URISyntaxException exception) {
            return null;
        }

        String path = uri.getRawPath();
        boolean extraParts =
            uri.getRawUserInfo() != null ||
            uri.getRawQuery() != null ||
            uri.getRawFragment() != null ||
            (path != null && !path.isEmpty() && !path.equals("/")) ||
            (uri.getPort() != -1 && uri.getPort() != 443);

        if (uri.getScheme() == null || !uri.getScheme().equalsIgnoreCase("https") || extraParts || uri.getHost() == null) {
            return null;
        }

        return normalizeDomain(uri.getHost());
    }

    /**
     * Resolve and validate the relying party id and origin of a request against the configured domains.
     * Fails closed with a {@link PolicyException} whose code is SecurityError (or DataError when nothing was supplied).
     */
    public static Resolved resolve(List<String> domains, String rpId, String origin) throws PolicyException {
        List<String> hosts = new ArrayList<>();
        if (domains != null) {
            for (String value : domains) {
                String host = normalizeDomain(value);
                if (host != null && isValidHostname(host) && !hosts.contains(host)) {
                    hosts.add(host);
                }
            }
        }

        if (hosts.isEmpty()) {
            throw new PolicyException(SECURITY_ERROR, "No passkey domains are configured for this app.");
        }

        String originHost = null;
        if (origin != null && !origin.trim().isEmpty()) {
            originHost = originHost(origin.trim());
            if (originHost == null || !hosts.contains(originHost)) {
                throw new PolicyException(SECURITY_ERROR, "The request origin must be an HTTPS origin of a configured passkey domain.");
            }
        }

        String requestedRpId = null;
        if (rpId != null && !rpId.trim().isEmpty()) {
            requestedRpId = normalizeDomain(rpId);
            if (requestedRpId == null || !isValidHostname(requestedRpId)) {
                throw new PolicyException(SECURITY_ERROR, "The relying party id is not a valid domain.");
            }
        }

        String effectiveRpId = requestedRpId != null ? requestedRpId : originHost;
        if (effectiveRpId == null) {
            throw new PolicyException(DATA_ERROR, "A relying party id or HTTPS origin is required.");
        }

        if (originHost != null) {
            if (!isAllowedRpIdForHost(effectiveRpId, originHost)) {
                throw new PolicyException(SECURITY_ERROR, "The relying party id does not match the request origin.");
            }
            return new Resolved(effectiveRpId, "https://" + originHost);
        }

        String match = null;
        for (String host : hosts) {
            if (isAllowedRpIdForHost(effectiveRpId, host)) {
                if (host.equals(effectiveRpId)) {
                    match = host;
                    break;
                }
                if (match == null) {
                    match = host;
                }
            }
        }

        if (match == null) {
            throw new PolicyException(SECURITY_ERROR, "The relying party id is not within the configured passkey domains.");
        }

        return new Resolved(effectiveRpId, "https://" + match);
    }
}
