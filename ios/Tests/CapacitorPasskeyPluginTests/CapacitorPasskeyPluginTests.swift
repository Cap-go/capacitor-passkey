import AuthenticationServices
import XCTest
@testable import CapacitorPasskeyPlugin

class CapacitorPasskeyPluginTests: XCTestCase {
    func testGetPluginVersion() {
        let implementation = CapacitorPasskey()
        XCTAssertEqual("8.0.0", implementation.getPluginVersion())
    }

    func testBase64URLRoundTrip() throws {
        let input = Data("capgo-passkey".utf8)
        let encoded = CapacitorPasskey.encodeBase64URL(input)
        let decoded = try CapacitorPasskey.decodeBase64URL(encoded)

        XCTAssertEqual(input, decoded)
    }

    func testErrorNameMatrix() {
        let cases: [(ASAuthorizationError.Code, String)] = [
            (.canceled, "NotAllowedError"),
            (.failed, "NotAllowedError"),
            (.notHandled, "NotAllowedError"),
        ]

        for (code, expected) in cases {
            XCTAssertEqual(
                CapacitorPasskey.errorName(for: code),
                expected,
                "ASAuthorizationError.Code rawValue \(code.rawValue)"
            )
        }

        if #available(iOS 18.0, *) {
            XCTAssertEqual(
                CapacitorPasskey.errorName(for: .matchedExcludedCredential),
                "InvalidStateError"
            )
        }
    }

    func testNativeErrorDetailsMatrix() throws {
        let associationFailure = NSError(
            domain: ASAuthorizationError.errorDomain,
            code: ASAuthorizationError.Code.failed.rawValue,
            userInfo: [NSLocalizedFailureReasonErrorKey: "Unable to verify webcredentials association"]
        )
        let associationDetails = try XCTUnwrap(CapacitorPasskey.nativeErrorDetails(from: associationFailure))
        XCTAssertEqual(associationDetails["code"] as? Int, 1004)
        XCTAssertEqual(associationDetails["platform"] as? String, "ios")
        XCTAssertEqual(associationDetails["domain"] as? String, ASAuthorizationError.errorDomain)
        XCTAssertEqual(
            associationDetails["failureReason"] as? String,
            "Unable to verify webcredentials association"
        )

        let canceled = NSError(
            domain: ASAuthorizationError.errorDomain,
            code: ASAuthorizationError.Code.canceled.rawValue,
            userInfo: [:]
        )
        let canceledDetails = try XCTUnwrap(CapacitorPasskey.nativeErrorDetails(from: canceled))
        XCTAssertEqual(canceledDetails["code"] as? Int, 1001)
        XCTAssertEqual(canceledDetails["platform"] as? String, "ios")
        XCTAssertNil(canceledDetails["failureReason"])

        let unrelated = NSError(domain: NSURLErrorDomain, code: NSURLErrorTimedOut, userInfo: nil)
        XCTAssertNil(CapacitorPasskey.nativeErrorDetails(from: unrelated))
    }

    // MARK: - Configured domain enforcement

    private let configuredDomains = ["signin.example.com", "example.com", "shop.example.co.uk"]

    private func assertRejected(
        rpId: String?,
        origin: String? = nil,
        domains: [String]? = nil,
        expectedName: String = "SecurityError",
        file: StaticString = #filePath,
        line: UInt = #line
    ) {
        XCTAssertThrowsError(
            try PasskeyDomainPolicy.resolve(domains: domains ?? configuredDomains, rpId: rpId, origin: origin),
            "rpId: \(rpId ?? "nil") origin: \(origin ?? "nil")",
            file: file,
            line: line
        ) { error in
            XCTAssertEqual((error as? PasskeyPluginError)?.name, expectedName, file: file, line: line)
        }
    }

    func testPolicyAcceptsConfiguredDomainAndDerivesOrigin() throws {
        let resolved = try PasskeyDomainPolicy.resolve(domains: configuredDomains, rpId: "signin.example.com", origin: nil)
        XCTAssertEqual(resolved, PasskeyDomainPolicy.Resolved(rpId: "signin.example.com", origin: "https://signin.example.com"))
    }

    func testPolicyAcceptsConfiguredParentRpIdWithConfiguredSubdomainOrigin() throws {
        let derived = try PasskeyDomainPolicy.resolve(domains: configuredDomains, rpId: "example.com", origin: nil)
        XCTAssertEqual(derived, PasskeyDomainPolicy.Resolved(rpId: "example.com", origin: "https://example.com"))

        let explicit = try PasskeyDomainPolicy.resolve(
            domains: configuredDomains,
            rpId: "example.com",
            origin: "https://signin.example.com"
        )
        XCTAssertEqual(explicit.origin, "https://signin.example.com")
    }

    func testPolicyDerivesRpIdFromConfiguredOrigin() throws {
        let resolved = try PasskeyDomainPolicy.resolve(domains: configuredDomains, rpId: nil, origin: "https://signin.example.com")
        XCTAssertEqual(resolved.rpId, "signin.example.com")
    }

    func testPolicyNormalizesCaseAndTrailingDot() throws {
        let resolved = try PasskeyDomainPolicy.resolve(domains: ["Signin.Example.com"], rpId: "SIGNIN.example.com.", origin: nil)
        XCTAssertEqual(resolved.rpId, "signin.example.com")
    }

    func testPolicyRejectsRpIdOutsideConfiguredDomains() {
        assertRejected(rpId: "example.com", domains: ["signin.example.com"])
        assertRejected(rpId: "evil.com")
        assertRejected(rpId: "notexample.com")
        assertRejected(rpId: "other.example.com")
        assertRejected(rpId: "evil.signin.example.com")
    }

    func testPolicyRejectsPublicSuffixes() {
        assertRejected(rpId: "com")
        assertRejected(rpId: "co.uk")
        assertRejected(rpId: "github.io", domains: ["app.github.io"])
        assertRejected(rpId: "co.th", domains: ["login.example.co.th"])
        assertRejected(rpId: "co.ke", origin: "https://login.example.co.ke", domains: ["login.example.co.ke"])
        XCTAssertNoThrow(try PasskeyDomainPolicy.resolve(domains: ["example.co.ke"], rpId: "example.co.ke", origin: nil))
    }

    func testPolicyRejectsOriginsOutsideConfiguredDomains() {
        let origins = [
            "https://evil.com",
            "https://other.example.com",
            "http://signin.example.com",
            "capacitor://localhost",
            "https://signin.example.com.evil.com",
            "https://evil.com@signin.example.com",
            "https://signin.example.com:8443",
            "https://signin.example.com/path",
            "not a url"
        ]

        for origin in origins {
            assertRejected(rpId: "example.com", origin: origin)
        }
    }

    func testPolicyRejectsRpIdThatIsNotSuffixOfOriginHost() {
        assertRejected(rpId: "shop.example.co.uk", origin: "https://signin.example.com")
        assertRejected(rpId: "co.uk", origin: "https://shop.example.co.uk")
        assertRejected(rpId: "signin.example.com", origin: "https://example.com")
    }

    func testPolicyRejectsMalformedRpIds() {
        assertRejected(rpId: "signin.example.com:8443")
        assertRejected(rpId: "signin.example.com/x")
        assertRejected(rpId: "127.0.0.1")
    }

    func testPolicyFailsClosedWithoutConfiguredDomains() {
        assertRejected(rpId: "example.com", domains: [])
    }

    func testPolicyRequiresRpIdOrOrigin() {
        assertRejected(rpId: nil, expectedName: "DataError")
    }

    func testPolicyMatchesPunycodeOriginToConfiguredDomain() throws {
        let domains = ["xn--bcher-kva.example"]
        let resolved = try PasskeyDomainPolicy.resolve(domains: domains, rpId: nil, origin: "https://xn--bcher-kva.example")
        XCTAssertEqual(resolved, PasskeyDomainPolicy.Resolved(rpId: "xn--bcher-kva.example", origin: "https://xn--bcher-kva.example"))
        let viaURL = try PasskeyDomainPolicy.resolve(domains: ["https://xn--bcher-kva.example"], rpId: "XN--BCHER-KVA.example", origin: nil)
        XCTAssertEqual(viaURL.rpId, "xn--bcher-kva.example")
    }

    func testPolicyAllowsLocalhostOnlyWhenConfigured() throws {
        let resolved = try PasskeyDomainPolicy.resolve(domains: ["localhost"], rpId: "localhost", origin: nil)
        XCTAssertEqual(resolved.rpId, "localhost")
        assertRejected(rpId: "localhost")
    }
}
