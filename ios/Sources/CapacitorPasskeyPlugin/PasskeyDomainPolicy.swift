import Foundation

/// Domain rules for passkey requests.
///
/// - The request origin must be `https://<configured domain>`.
/// - The relying party id must be that domain or a registrable suffix of it.
enum PasskeyDomainPolicy {
    struct Resolved: Equatable {
        let rpId: String
        let origin: String
    }

    static let securityErrorName = "SecurityError"

    /// Common multi-label public suffixes. A relying party id can never be one of these.
    static let publicSuffixes: Set<String> = [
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
    ]

    static func normalizeDomain(_ value: String?) -> String? {
        guard var normalized = value?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(), !normalized.isEmpty else {
            return nil
        }

        if normalized.contains("://") {
            guard let host = URLComponents(string: normalized)?.host, !host.isEmpty else {
                return nil
            }
            normalized = host.lowercased()
        }

        if normalized.hasSuffix(".") {
            normalized.removeLast()
        }

        return normalized.isEmpty ? nil : normalized
    }

    static func resolve(domains: [String], rpId: String?, origin: String?) throws -> Resolved {
        var hosts: [String] = []
        for value in domains {
            if let host = normalizeDomain(value), isValidHostname(host), !hosts.contains(host) {
                hosts.append(host)
            }
        }

        guard !hosts.isEmpty else {
            throw PasskeyPluginError(name: securityErrorName, message: "No passkey domains are configured for this app.")
        }

        var originHost: String?
        if let origin, !origin.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            guard let host = httpsOriginHost(origin.trimmingCharacters(in: .whitespacesAndNewlines)), hosts.contains(host) else {
                throw PasskeyPluginError(
                    name: securityErrorName,
                    message: "The request origin must be an HTTPS origin of a configured passkey domain."
                )
            }
            originHost = host
        }

        var requestedRpId: String?
        if let rpId, !rpId.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            guard let normalized = normalizeDomain(rpId), isValidHostname(normalized) else {
                throw PasskeyPluginError(name: securityErrorName, message: "The relying party id is not a valid domain.")
            }
            requestedRpId = normalized
        }

        guard let effectiveRpId = requestedRpId ?? originHost else {
            throw PasskeyPluginError(name: "DataError", message: "A relying party id or HTTPS origin is required.")
        }

        if let originHost {
            guard isAllowedRpId(effectiveRpId, forHost: originHost) else {
                throw PasskeyPluginError(name: securityErrorName, message: "The relying party id does not match the request origin.")
            }
            return Resolved(rpId: effectiveRpId, origin: "https://\(originHost)")
        }

        let candidates = hosts.filter { isAllowedRpId(effectiveRpId, forHost: $0) }
        guard let host = candidates.contains(effectiveRpId) ? effectiveRpId : candidates.first else {
            throw PasskeyPluginError(
                name: securityErrorName,
                message: "The relying party id is not within the configured passkey domains."
            )
        }

        return Resolved(rpId: effectiveRpId, origin: "https://\(host)")
    }

    private static func httpsOriginHost(_ origin: String) -> String? {
        guard let components = URLComponents(string: origin),
              components.scheme?.lowercased() == "https",
              components.user == nil,
              components.password == nil,
              components.query == nil,
              components.fragment == nil,
              components.path.isEmpty || components.path == "/",
              components.port == nil || components.port == 443,
              let host = components.host else {
            return nil
        }

        return normalizeDomain(host)
    }

    private static func isValidHostname(_ value: String) -> Bool {
        if value.count > 253 || value.contains(":") || value.allSatisfy({ $0 == "." || $0.isASCII && $0.isNumber }) {
            return false
        }

        return value.split(separator: ".", omittingEmptySubsequences: false).allSatisfy { label in
            guard (1...63).contains(label.count), label.first != "-", label.last != "-" else {
                return false
            }
            return label.allSatisfy { $0.isASCII && ($0.isLowercase || $0.isNumber || $0 == "-") }
        }
    }

    private static func isPublicSuffix(_ value: String) -> Bool {
        publicSuffixes.contains(value) || (!value.contains(".") && value != "localhost")
    }

    private static func isAllowedRpId(_ rpId: String, forHost host: String) -> Bool {
        if rpId == host {
            return !publicSuffixes.contains(rpId) && (rpId.contains(".") || rpId == "localhost")
        }

        return host.hasSuffix(".\(rpId)") && !isPublicSuffix(rpId)
    }
}
