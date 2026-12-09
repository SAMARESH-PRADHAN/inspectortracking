import * as schema from "./schema.js";
export declare const db: any;
export declare function checkDatabaseConnection(): Promise<{
    ok: boolean;
    message: string;
    version?: string;
}>;
export { schema };
