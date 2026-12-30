package com.sanmingfa.paipan;

import java.io.InputStream;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * 更新检查用到的纯逻辑（不依赖 Android API，可在普通 JVM 上单测）。
 */
final class UpdateUtil {
    private UpdateUtil() {
    }

    /**
     * 把 Release 标签转成 versionCode，规则与 build_apk.py 一致：主版本 * 10000 + 次版本 * 100。
     * "v0.26" / "0.26" / "v0.26-beta" → 2600；解析不出来返回 0。
     */
    static int codeOf(String tag) {
        if (tag == null) return 0;
        String s = tag.trim();
        if (s.startsWith("v") || s.startsWith("V")) s = s.substring(1);
        String[] p = s.split("\\.");
        if (p.length < 2) return 0;
        try {
            int major = Integer.parseInt(p[0].replaceAll("[^0-9].*$", ""));
            int minor = Integer.parseInt(p[1].replaceAll("[^0-9].*$", ""));
            if (major < 0 || minor < 0) return 0;
            return major * 10000 + minor * 100;
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    /** 线上标签是否比本机版本新 */
    static boolean isNewer(String tag, int localCode) {
        int remote = codeOf(tag);
        return remote > 0 && remote > localCode;
    }

    /** 显示用的版本名：v0.26 */
    static String label(String tag) {
        if (tag == null) return "";
        String s = tag.trim();
        return (s.startsWith("v") || s.startsWith("V")) ? s : "v" + s;
    }

    /** 安装包大小：不足 1 MB 显示 KB，否则显示 MB */
    static String humanSize(long bytes) {
        if (bytes <= 0) return "";
        if (bytes < 1024L * 1024L) return Math.max(1, bytes / 1024) + " KB";
        return String.format(Locale.US, "%.1f MB", bytes / 1048576.0);
    }

    /** 流式算 SHA-256，返回小写十六进制串 */
    static String sha256Hex(InputStream in) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        byte[] d = md.digest();
        StringBuilder sb = new StringBuilder(d.length * 2);
        for (byte b : d) sb.append(String.format(Locale.US, "%02x", b & 0xff));
        return sb.toString();
    }
}
