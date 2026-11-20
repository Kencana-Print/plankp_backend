const {
    S3Client,
    PutObjectCommand,
    DeleteObjectCommand,
} = require("@aws-sdk/client-s3");
const fs = require("fs");
const path = require("path");

const region =
    process.env.AWS_REGION || process.env.S3_REGION || "ap-southeast-1";
const accessKeyId =
    process.env.AWS_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY || "";
const secretAccessKey =
    process.env.AWS_SECRET_ACCESS_KEY || process.env.S3_SECRET_KEY || "";
const bucket =
    process.env.AWS_BUCKET_NAME || process.env.S3_BUCKET || "plankp-images";
const endpoint = process.env.AWS_S3_ENDPOINT || process.env.S3_ENDPOINT;
const publicBaseUrl =
    process.env.AWS_S3_PUBLIC_URL || process.env.S3_PUBLIC_URL;

const isS3Configured = Boolean(accessKeyId && secretAccessKey);

let s3Client = null;
if (isS3Configured) {
    const config = {
        region,
        credentials: {
            accessKeyId,
            secretAccessKey,
        },
    };
    if (endpoint) {
        config.endpoint = endpoint;
        config.forcePathStyle = true;
    }
    s3Client = new S3Client(config);
}

/**
 * Mendapatkan URL publik file di S3
 * @param {string} filename
 * @returns {string}
 */
const getS3Url = (filename) => {
    if (!filename) return null;
    const cleanFilename = path.basename(filename);
    if (publicBaseUrl) {
        return `${publicBaseUrl.replace(/\/+$/, "")}/${cleanFilename}`;
    }
    if (endpoint) {
        return `${endpoint.replace(/\/+$/, "")}/${bucket}/realisasi/${cleanFilename}`;
    }
    return `https://${bucket}.s3.${region}.amazonaws.com/realisasi/${cleanFilename}`;
};

/**
 * Upload file lokal atau buffer ke S3 pada path `realisasi/{filename}`
 * @param {string|Buffer} source - Path file absolut atau Buffer
 * @param {string} filename - Nama file
 * @param {string} [contentType="image/jpeg"]
 * @returns {Promise<string>} URL publik S3
 */
const uploadToS3 = async (
    source,
    filename,
    contentType = "image/jpeg",
    acl = "public-read",
) => {
    if (!isS3Configured || !s3Client) {
        throw new Error("AWS S3 belum dikonfigurasi (kunci akses kosong)");
    }

    const cleanFilename = path.basename(filename);
    const key = `realisasi/${cleanFilename}`;
    const body = Buffer.isBuffer(source) ? source : fs.readFileSync(source);

    const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        ACL: acl,
    });

    await s3Client.send(command);
    return getS3Url(cleanFilename);
};

/**
 * Hapus file dari S3 pada path `realisasi/{filename}`
 * @param {string} filename
 */
const deleteFromS3 = async (filename) => {
    if (!isS3Configured || !s3Client || !filename) return;

    try {
        const cleanFilename = path.basename(filename);
        const key = `realisasi/${cleanFilename}`;
        const command = new DeleteObjectCommand({
            Bucket: bucket,
            Key: key,
        });
        await s3Client.send(command);
    } catch (err) {
        console.error(`[S3] Gagal menghapus ${filename}:`, err.message);
    }
};

module.exports = {
    isS3Configured,
    uploadToS3,
    deleteFromS3,
    getS3Url,
};
