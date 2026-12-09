export declare const MAX_PHOTO_BYTES: number;
export declare function compressPhoto(input: Buffer, mime: string, maxBytes?: number): Promise<{
    buffer: Buffer;
    mime: string;
}>;
