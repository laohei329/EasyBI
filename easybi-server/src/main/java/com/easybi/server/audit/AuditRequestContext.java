package com.easybi.server.audit;

/** 当前 HTTP 请求的审计上下文（Filter 写入，AOP 读取）。 */
public final class AuditRequestContext {

    private static final ThreadLocal<Holder> CONTEXT = new ThreadLocal<>();

    private AuditRequestContext() {
    }

    public static void set(String ip, String userAgent) {
        CONTEXT.set(new Holder(ip, userAgent));
    }

    public static String ip() {
        Holder h = CONTEXT.get();
        return h != null ? h.ip : null;
    }

    public static String userAgent() {
        Holder h = CONTEXT.get();
        return h != null ? h.userAgent : null;
    }

    public static void clear() {
        CONTEXT.remove();
    }

    private record Holder(String ip, String userAgent) {
    }
}
