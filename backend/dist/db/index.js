import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema.js";
import * as dotenv from "dotenv";
dotenv.config();
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
    console.warn("WARNING: DATABASE_URL is not set.");
}
// Prefer explicit config for remote Hostinger stability
function createPool() {
    // If DATABASE_URL is set as mysql://..., mysql2 can parse it
    // but explicit options are more reliable over remote connections.
    const url = connectionString
        ? new URL(connectionString)
        : null;
    if (!url) {
        return null;
    }
    return mysql.createPool({
        host: url.hostname, // srv1128.hstgr.io from your PC
        port: Number(url.port || 3306),
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        database: url.pathname.replace(/^\//, ""),
        waitForConnections: true,
        connectionLimit: 3, // Hostinger remote limits are low
        maxIdle: 2,
        idleTimeout: 30000,
        queueLimit: 0,
        enableKeepAlive: true,
        keepAliveInitialDelay: 5000,
        connectTimeout: 30000,
        // helps recover after ECONNRESET
        dateStrings: false,
    });
}
let pool = createPool();
export const db = pool ? drizzle(pool, { schema, mode: "default" }) : null;
export async function checkDatabaseConnection() {
    if (!connectionString || !pool) {
        return { ok: false, message: "DATABASE_URL is not configured." };
    }
    try {
        const conn = await pool.getConnection();
        try {
            const [rows] = await conn.query("SELECT VERSION() AS version");
            const version = rows?.[0]?.version || "MySQL";
            return { ok: true, message: "Database connected successfully", version };
        }
        finally {
            conn.release();
        }
    }
    catch (error) {
        // recreate pool once on fatal connection errors
        try {
            await pool.end();
        }
        catch { }
        pool = createPool();
        return { ok: false, message: error?.message || "Unknown database connection error" };
    }
}
export { schema };
