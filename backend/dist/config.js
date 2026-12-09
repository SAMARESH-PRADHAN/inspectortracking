import * as dotenv from "dotenv";
dotenv.config();
export const config = {
    port: Number(process.env.PORT) || 3001,
    databaseUrl: process.env.DATABASE_URL || "",
    jwt: {
        accessSecret: process.env.JWT_ACCESS_SECRET || "dev_access_secret_min_32_characters_long_12345",
        refreshSecret: process.env.JWT_REFRESH_SECRET || "dev_refresh_secret_min_32_characters_long_12345",
        accessExpiresIn: "15m",
        refreshExpiresInDays: 7,
        employeeSessionHours: Number(process.env.EMPLOYEE_SESSION_HOURS) || 18,
    },
    corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:5173,http://localhost:3000,https://inspector-trackimg2.vercel.app")
        .split(",")
        .map((o) => o.trim()),
    internalCleanupSecret: process.env.INTERNAL_CLEANUP_SECRET || "dev_cleanup_secret",
    gpsMaxAccuracyMeters: Number(process.env.GPS_MAX_ACCURACY_METERS) || 100,
    timeDiffFlagThresholdMinutes: Number(process.env.TIME_DIFF_FLAG_THRESHOLD_MINUTES) || 10,
    photoRetentionDays: Number(process.env.PHOTO_RETENTION_DAYS) || 7,
    importantPhotoRetentionDays: Number(process.env.IMPORTANT_PHOTO_RETENTION_DAYS) || 30,
    notificationRetentionDays: Number(process.env.NOTIFICATION_RETENTION_DAYS || 3),
    s3: {
        endpoint: process.env.AWS_ENDPOINT_URL_S3 || "",
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
        region: process.env.AWS_REGION || "ap-southeast-1",
        bucket: process.env.AWS_S3_BUCKET || "inspector-pics",
    },
};
