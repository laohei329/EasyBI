package com.easybi.server.security;

import java.net.InetAddress;
import java.util.List;

/** 判断 remoteAddr 是否命中可信反代配置（精确 IP 或 CIDR）。 */
public final class TrustedProxyMatcher {

    private TrustedProxyMatcher() {
    }

    public static boolean matches(String remoteAddr, List<String> trustedEntries) {
        if (remoteAddr == null || remoteAddr.isBlank() || trustedEntries == null || trustedEntries.isEmpty()) {
            return false;
        }
        String normalized = normalize(remoteAddr);
        for (String entry : trustedEntries) {
            if (entry == null || entry.isBlank()) {
                continue;
            }
            String trimmed = entry.trim();
            if (trimmed.contains("/")) {
                if (matchesCidr(normalized, trimmed)) {
                    return true;
                }
            } else if (trimmed.equalsIgnoreCase(normalized)) {
                return true;
            }
        }
        return false;
    }

    private static boolean matchesCidr(String ip, String cidr) {
        int slash = cidr.indexOf('/');
        if (slash <= 0 || slash >= cidr.length() - 1) {
            return false;
        }
        try {
            int prefix = Integer.parseInt(cidr.substring(slash + 1).trim());
            InetAddress address = InetAddress.getByName(ip);
            InetAddress network = InetAddress.getByName(cidr.substring(0, slash).trim());
            byte[] addrBytes = address.getAddress();
            byte[] networkBytes = network.getAddress();
            if (addrBytes.length != networkBytes.length) {
                return false;
            }
            if (prefix < 0 || prefix > addrBytes.length * 8) {
                return false;
            }
            int fullBytes = prefix / 8;
            int remainingBits = prefix % 8;
            for (int i = 0; i < fullBytes; i++) {
                if (addrBytes[i] != networkBytes[i]) {
                    return false;
                }
            }
            if (remainingBits == 0) {
                return true;
            }
            int mask = 0xFF << (8 - remainingBits);
            return (addrBytes[fullBytes] & mask) == (networkBytes[fullBytes] & mask);
        } catch (Exception e) {
            return false;
        }
    }

    static String normalize(String addr) {
        if (addr == null) {
            return "";
        }
        if ("0:0:0:0:0:0:0:1".equals(addr)) {
            return "::1";
        }
        return addr;
    }
}
