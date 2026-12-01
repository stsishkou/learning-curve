import Foundation
import Security

/// The token a signed-in device sends. Nothing writes one until the server has accounts: in local mode there is none.
public enum DeviceToken {
    public static func read() -> String? {
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: "learning-curve",
            kSecAttrAccount: "device-token",
            kSecReturnData: true,
            kSecMatchLimit: kSecMatchLimitOne,
        ]
        var found: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &found) == errSecSuccess, let data = found as? Data else {
            return nil
        }
        let token = String(decoding: data, as: UTF8.self)
        return token.isEmpty ? nil : token
    }
}
