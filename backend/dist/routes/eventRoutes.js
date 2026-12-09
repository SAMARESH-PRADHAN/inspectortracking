import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { requireAuth } from "../middlewares/auth.js";
import { verifyAccessToken } from "../lib/jwt.js";
import { addSseClient } from "../lib/events.js";
export const eventRoutes = new Hono();
async function sseAuth(c, next) {
    const authHeader = c.req.header("Authorization");
    if (authHeader && authHeader.startsWith("Bearer ")) {
        return requireAuth(c, next);
    }
    const token = c.req.query("token");
    if (!token) {
        return c.json({ error: "Unauthorized: Missing token" }, 401);
    }
    try {
        const payload = verifyAccessToken(token);
        c.set("user", payload);
        return next();
    }
    catch {
        return c.json({ error: "Unauthorized: Invalid or expired token" }, 401);
    }
}
eventRoutes.get("/", sseAuth, async (c) => {
    const user = c.get("user");
    c.header("Cache-Control", "no-cache");
    c.header("X-Accel-Buffering", "no");
    return streamSSE(c, async (stream) => {
        const removeClient = addSseClient({
            userId: user.userId,
            role: user.role,
            send: async (event, data) => {
                await stream.writeSSE({ event, data });
            },
        });
        const pingTimer = setInterval(() => {
            stream.writeSSE({ event: "ping", data: String(Date.now()) }).catch(() => {
                clearInterval(pingTimer);
                removeClient();
            });
        }, 25000);
        stream.onAbort(() => {
            clearInterval(pingTimer);
            removeClient();
        });
        await stream.writeSSE({
            event: "connected",
            data: JSON.stringify({ userId: user.userId, role: user.role }),
        });
        // Keep the SSE stream open until the client disconnects
        await new Promise((resolve) => {
            stream.onAbort(() => resolve());
        });
    });
});
