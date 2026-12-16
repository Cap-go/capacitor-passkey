import Foundation

/// Domain rules for passkey requests.
///
/// - The relying party id must be one of the configured domains.
/// - The request origin must be `https://<configured domain>` whose host is the relying party id or a subdomain of it.
///
/// Domains are compared in their ASCII form. Internationalized domains must be configured and passed in punycode.
enum PasskeyDomainPolicy {
    struct Resolved: Equatable {
        let rpId: String
        let origin: String
    }

    static let securityErrorName = "SecurityError"


    static func normalizeDomain(_ value: String?) -> String? {
        guard var normalized = value?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased(), !normalized.isEmpty else {
            return nil
        }

        if normalized.contains("://") {
            guard let host = asciiHost(URLComponents(string: normalized)), !host.isEmpty else {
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

        guard hosts.contains(effectiveRpId) else {
            throw PasskeyPluginError(
                name: securityErrorName,
                message: "The relying party id must be one of the configured passkey domains."
            )
        }

        if let originHost {
            guard isRpId(effectiveRpId, forHost: originHost) else {
                throw PasskeyPluginError(name: securityErrorName, message: "The relying party id does not match the request origin.")
            }
            return Resolved(rpId: effectiveRpId, origin: "https://\(originHost)")
        }

        return Resolved(rpId: effectiveRpId, origin: "https://\(effectiveRpId)")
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
              let host = asciiHost(components) else {
            return nil
        }

        return normalizeDomain(host)
    }

    private static func isValidHostname(_ value: String) -> Bool {
        if value.count > 253 || value.contains(":") || value.allSatisfy({ $0 == "." || $0.isASCII && $0.isNumber }) {
            return false
        }

        if !value.contains(".") && value != "localhost" {
            return false
        }

        return value.split(separator: ".", omittingEmptySubsequences: false).allSatisfy { label in
            guard (1...63).contains(label.count), label.first != "-", label.last != "-" else {
                return false
            }
            return label.allSatisfy { $0.isASCII && ($0.isLowercase || $0.isNumber || $0 == "-") }
        }
    }

    /// Host in ASCII form. `host` can return a decoded Unicode name for punycode hosts, `encodedHost` keeps punycode.
    private static func asciiHost(_ components: URLComponents?) -> String? {
        components?.encodedHost ?? components?.host
    }

    private static func isRpId(_ rpId: String, forHost host: String) -> Bool {
        rpId == host || host.hasSuffix(".\(rpId)")
    }
}
