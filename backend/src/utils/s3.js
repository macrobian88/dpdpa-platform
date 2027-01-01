import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import env from '../config/env.js';
import logger from './logger.js';

const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

/**
 * Uploads a file buffer to S3.
 * @param {object} options
 * @param {Buffer} options.buffer - File contents
 * @param {string} options.key - S3 object key
 * @param {string} options.contentType - MIME type
 * @returns {Promise<object>} S3 PutObject response
 */
export async function uploadToS3({ buffer, key, contentType }) {
  const command = new PutObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
    Body: buffer,
    ContentType: contentType,
    ServerSideEncryption: 'AES256',
  });
  return s3Client.send(command);
}

/**
 * Generates a presigned URL for downloading an S3 object.
 * @param {string} key - S3 object key
 * @param {number} [expiresIn=3600] - URL validity in seconds
 * @returns {Promise<string>} Presigned URL
 */
export async function getPresignedUrl(key, expiresIn = 3600) {
  const command = new GetObjectCommand({
    Bucket: env.AWS_S3_BUCKET,
    Key: key,
  });
  return getSignedUrl(s3Client, command, { expiresIn });
}

/**
 * Tests S3 connectivity by checking if the configured bucket exists.
 * @returns {Promise<boolean>} True if bucket is accessible
 */
export async function testS3Connection() {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: env.AWS_S3_BUCKET }));
    return true;
  } catch (error) {
    logger.error('S3 connection check failed:', error.message);
    return false;
  }
}

export { s3Client };
