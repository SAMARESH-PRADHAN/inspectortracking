// import { neon, Pool } from "@neondatabase/serverless";
// import { drizzle } from "drizzle-orm/neon-http";
// import * as schema from "./schema.js";
// import * as dotenv from "dotenv";

// dotenv.config();

// const connectionString = process.env.DATABASE_URL;

// if (!connectionString) {
//   console.warn("WARNING: DATABASE_URL is not set. Database operations will fail until configured.");
// }

// const sql = neon(connectionString || "");
// export const db = drizzle(sql, { schema });

// /**
//  * Verifies active database connectivity by executing a lightweight query.
//  */
// export async function checkDatabaseConnection(): Promise<{ ok: boolean; message: string; version?: string }> {
//   if (!connectionString) {
//     return { ok: false, message: "DATABASE_URL is not configured in environment." };
//   }
//   try {
//     const result = await sql`SELECT version() AS version;`;
//     const version = (result && result[0] && (result[0] as { version: string }).version) || "PostgreSQL (Neon)";
//     return { ok: true, message: "Database connected successfully", version };
//   } catch (error: any) {
//     return { ok: false, message: error?.message || "Unknown database connection error" };
//   }
// }

// export { schema };



// import { drizzle } from "drizzle-orm/mysql2";
// import mysql from "mysql2/promise";
// import * as schema from "./schema.js";
// import * as dotenv from "dotenv";

// dotenv.config();

// const connectionString = process.env.DATABASE_URL;

// if (!connectionString) {
//   console.warn("WARNING: DATABASE_URL is not set. Database operations will fail until configured.");
// }

// const pool = connectionString
//   ? mysql.createPool(connectionString)
//   : null;

// export const db = pool
//   ? drizzle(pool, { schema, mode: "default" })
//   : (null as any);

// export async function checkDatabaseConnection(): Promise<{
//   ok: boolean;
//   message: string;
//   version?: string;
// }> {
//   if (!connectionString || !pool) {
//     return { ok: false, message: "DATABASE_URL is not configured in environment." };
//   }
//   try {
//     const [rows] = await pool.query("SELECT VERSION() AS version");
//     const version = (rows as any)?.[0]?.version || "MySQL";
//     return { ok: true, message: "Database connected successfully", version };
//   } catch (error: any) {
//     return { ok: false, message: error?.message || "Unknown database connection error" };
//   }
// }

// export { schema };


// import { drizzle } from "drizzle-orm/mysql2";
// import mysql from "mysql2/promise";
// import * as schema from "./schema.js";
// import * as dotenv from "dotenv";

// dotenv.config();

// const connectionString = process.env.DATABASE_URL;

// if (!connectionString) {
//   console.warn("WARNING: DATABASE_URL is not set.");
// }

// const pool = connectionString
//   ? mysql.createPool({
//       uri: connectionString,
//       waitForConnections: true,
//       connectionLimit: 5,
//       enableKeepAlive: true,
//       keepAliveInitialDelay: 10000,
//       connectTimeout: 20000,
//     })
//   : null;

// export const db = pool ? drizzle(pool, { schema, mode: "default" }) : (null as any);

// export async function checkDatabaseConnection() {
//   if (!connectionString || !pool) {
//     return { ok: false, message: "DATABASE_URL is not configured." };
//   }
//   try {
//     const [rows] = await pool.query("SELECT VERSION() AS version");
//     const version = (rows as any)?.[0]?.version || "MySQL";
//     return { ok: true, message: "Database connected successfully", version };
//   } catch (error: any) {
//     return { ok: false, message: error?.message || "Unknown database connection error" };
//   }
// }

// export { schema };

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
    host: url.hostname,          // srv1128.hstgr.io from your PC
    port: Number(url.port || 3306),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ""),
    waitForConnections: true,
    connectionLimit: 3,          // Hostinger remote limits are low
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

export const db = pool ? drizzle(pool, { schema, mode: "default" }) : (null as any);

export async function checkDatabaseConnection(): Promise<{
  ok: boolean;
  message: string;
  version?: string;
}> {
  if (!connectionString || !pool) {
    return { ok: false, message: "DATABASE_URL is not configured." };
  }
  try {
    const conn = await pool.getConnection();
    try {
      const [rows] = await conn.query("SELECT VERSION() AS version");
      const version = (rows as any)?.[0]?.version || "MySQL";
      return { ok: true, message: "Database connected successfully", version };
    } finally {
      conn.release();
    }
  } catch (error: any) {
    // recreate pool once on fatal connection errors
    try {
      await pool.end();
    } catch {}
    pool = createPool();
    return { ok: false, message: error?.message || "Unknown database connection error" };
  }
}

export { schema };