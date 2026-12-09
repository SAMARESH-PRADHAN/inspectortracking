import sharp from "sharp";
export const MAX_PHOTO_BYTES = 200 * 1024;
export async function compressPhoto(input, mime, maxBytes = MAX_PHOTO_BYTES) {
    if (input.length <= maxBytes)
        return { buffer: input, mime }; // already small
    const edges = [1600, 1400, 1200, 1000, 800];
    const qualities = [80, 72, 65, 58, 50];
    let last = input;
    for (const edge of edges) {
        for (const q of qualities) {
            last = await sharp(input)
                .rotate() // respect orientation
                .resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true })
                .jpeg({ quality: q, mozjpeg: true })
                .toBuffer();
            if (last.length <= maxBytes)
                return { buffer: last, mime: "image/jpeg" };
        }
    }
    return { buffer: last, mime: "image/jpeg" };
}
