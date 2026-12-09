import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadBucketCommand, } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "../config.js";
const s3Client = new S3Client({
    endpoint: config.s3.endpoint || undefined,
    region: config.s3.region,
    credentials: {
        accessKeyId: config.s3.accessKeyId,
        secretAccessKey: config.s3.secretAccessKey,
    },
    forcePathStyle: true,
});
export const s3Service = {
    isConfigured() {
        return Boolean(config.s3.endpoint &&
            config.s3.accessKeyId &&
            config.s3.secretAccessKey &&
            config.s3.bucket);
    },
    async uploadPhoto(key, buffer, mime) {
        await s3Client.send(new PutObjectCommand({
            Bucket: config.s3.bucket,
            Key: key,
            Body: buffer,
            ContentType: mime,
        }));
        return key;
    },
    async getPresignedPhotoUrl(key, expiresInSeconds = 3600) {
        const command = new GetObjectCommand({
            Bucket: config.s3.bucket,
            Key: key,
        });
        return getSignedUrl(s3Client, command, { expiresIn: expiresInSeconds });
    },
    async getPhotoBuffer(key) {
        const out = await s3Client.send(new GetObjectCommand({ Bucket: config.s3.bucket, Key: key }));
        const bytes = await out.Body.transformToByteArray();
        return { buffer: Buffer.from(bytes), mime: out.ContentType };
    },
    async deletePhoto(key) {
        await s3Client.send(new DeleteObjectCommand({
            Bucket: config.s3.bucket,
            Key: key,
        }));
    },
    async checkBucketConnection() {
        if (!this.isConfigured()) {
            return { ok: false, message: "S3 environment variables not configured" };
        }
        try {
            await s3Client.send(new HeadBucketCommand({ Bucket: config.s3.bucket }));
            return { ok: true };
        }
        catch (err) {
            return { ok: false, message: err?.message || "Failed to reach S3 bucket" };
        }
    },
};
