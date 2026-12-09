export declare const s3Service: {
    isConfigured(): boolean;
    uploadPhoto(key: string, buffer: Buffer, mime: string): Promise<string>;
    getPresignedPhotoUrl(key: string, expiresInSeconds?: number): Promise<string>;
    getPhotoBuffer(key: string): Promise<{
        buffer: Buffer;
        mime?: string;
    }>;
    deletePhoto(key: string): Promise<void>;
    checkBucketConnection(): Promise<{
        ok: boolean;
        message?: string;
    }>;
};
