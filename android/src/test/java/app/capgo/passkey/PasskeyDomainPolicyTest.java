package app.capgo.passkey;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.fail;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.Test;

public class PasskeyDomainPolicyTest {

    private static final List<String> DOMAINS = Arrays.asList("signin.example.com", "example.com", "shop.example.co.uk");

    private static String failureCode(List<String> domains, String rpId, String origin) {
        try {
            PasskeyDomainPolicy.resolve(domains, rpId, origin);
        } catch (PasskeyDomainPolicy.PolicyException exception) {
            return exception.code;
        }
        return null;
    }

    private static void assertRejected(String rpId, String origin) {
        assertEquals("SecurityError", failureCode(DOMAINS, rpId, origin));
    }

    @Test
    public void acceptsConfiguredDomainAndDerivesOrigin() throws Exception {
        PasskeyDomainPolicy.Resolved resolved = PasskeyDomainPolicy.resolve(DOMAINS, "signin.example.com", null);
        assertEquals("signin.example.com", resolved.rpId);
        assertEquals("https://signin.example.com", resolved.origin);
    }

    @Test
    public void acceptsConfiguredParentRpIdWithConfiguredSubdomainOrigin() throws Exception {
        PasskeyDomainPolicy.Resolved resolved = PasskeyDomainPolicy.resolve(DOMAINS, "example.com", "https://signin.example.com");
        assertEquals("example.com", resolved.rpId);
        assertEquals("https://signin.example.com", resolved.origin);

        resolved = PasskeyDomainPolicy.resolve(DOMAINS, "example.com", null);
        assertEquals("https://example.com", resolved.origin);
    }

    @Test
    public void derivesRpIdFromConfiguredOrigin() throws Exception {
        PasskeyDomainPolicy.Resolved resolved = PasskeyDomainPolicy.resolve(DOMAINS, null, "https://signin.example.com");
        assertEquals("signin.example.com", resolved.rpId);
    }

    @Test
    public void normalizesCaseAndTrailingDot() throws Exception {
        PasskeyDomainPolicy.Resolved resolved = PasskeyDomainPolicy.resolve(
            Collections.singletonList("Signin.Example.com"),
            "SIGNIN.example.com.",
            null
        );
        assertEquals("signin.example.com", resolved.rpId);
    }

    @Test
    public void rejectsRpIdOutsideConfiguredDomains() {
        assertEquals("SecurityError", failureCode(Collections.singletonList("signin.example.com"), "example.com", null));
        assertRejected("evil.com", null);
        assertRejected("notexample.com", null);
        assertRejected("other.example.com", null);
        assertRejected("evil.signin.example.com", null);
    }

    @Test
    public void rejectsPublicSuffixes() {
        assertRejected("com", null);
        assertRejected("co.uk", null);
        assertEquals("SecurityError", failureCode(Collections.singletonList("app.github.io"), "github.io", null));
        assertEquals("SecurityError", failureCode(Collections.singletonList("login.example.co.th"), "co.th", null));
        assertEquals(
            "SecurityError",
            failureCode(Collections.singletonList("login.example.co.ke"), "co.ke", "https://login.example.co.ke")
        );
        assertNull(failureCode(Collections.singletonList("example.co.ke"), "example.co.ke", null));
    }

    @Test
    public void rejectsOriginsOutsideConfiguredDomains() {
        assertRejected("example.com", "https://evil.com");
        assertRejected("example.com", "https://other.example.com");
        assertRejected("example.com", "http://signin.example.com");
        assertRejected("example.com", "capacitor://localhost");
        assertRejected("example.com", "https://signin.example.com.evil.com");
        assertRejected("example.com", "https://evil.com@signin.example.com");
        assertRejected("example.com", "https://signin.example.com:8443");
        assertRejected("example.com", "https://signin.example.com/path");
        assertRejected("example.com", "not a url");
    }

    @Test
    public void rejectsRpIdThatIsNotSuffixOfOriginHost() {
        assertRejected("shop.example.co.uk", "https://signin.example.com");
        assertRejected("co.uk", "https://shop.example.co.uk");
        assertRejected("signin.example.com", "https://example.com");
    }

    @Test
    public void rejectsMalformedRpIds() {
        assertRejected("signin.example.com:8443", null);
        assertRejected("signin.example.com/x", null);
        assertRejected("127.0.0.1", null);
    }

    @Test
    public void failsClosedWithoutConfiguredDomains() {
        assertEquals("SecurityError", failureCode(Collections.<String>emptyList(), "example.com", null));
        assertEquals("SecurityError", failureCode(null, "example.com", null));
    }

    @Test
    public void requiresRpIdOrOrigin() {
        assertEquals("DataError", failureCode(DOMAINS, null, null));
    }

    @Test
    public void allowsLocalhostOnlyWhenConfigured() throws Exception {
        assertEquals("localhost", PasskeyDomainPolicy.resolve(Collections.singletonList("localhost"), "localhost", null).rpId);
        assertRejected("localhost", null);
    }

    @Test
    public void normalizeDomainHandlesUrlsAndBlanks() {
        assertEquals("signin.example.com", PasskeyDomainPolicy.normalizeDomain("https://Signin.Example.com/path"));
        assertNull(PasskeyDomainPolicy.normalizeDomain("  "));
        assertNull(PasskeyDomainPolicy.normalizeDomain(null));
        try {
            PasskeyDomainPolicy.resolve(DOMAINS, "evil.com", null);
            fail("expected rejection");
        } catch (PasskeyDomainPolicy.PolicyException expected) {
            assertEquals("SecurityError", expected.code);
        }
    }
}
