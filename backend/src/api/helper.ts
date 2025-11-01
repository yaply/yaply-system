import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import dotenv from "dotenv";
import crypto from "crypto";
import axios from "axios";

dotenv.config();

const r2 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT, // e.g. https://<accountid>.r2.cloudflarestorage.com
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY!,
    secretAccessKey: process.env.R2_SECRET_KEY!,
  },
});

export async function uploadToR2(fileBuffer: Buffer, mimeType: string): Promise<string> {
  const fileName = crypto.randomUUID(); // generate random name
  const bucket = process.env.R2_BUCKET!;

  const cmd = new PutObjectCommand({
    Bucket: bucket,
    Key: fileName,
    Body: fileBuffer,
    ContentType: mimeType,
  });

  await r2.send(cmd);

  return `${process.env.R2_PUBLIC_BASE}/${fileName}`;
}


export async function uploadToR2__link(imageUrl: string): Promise<string> {
  const response = await axios.get(imageUrl, { responseType: "arraybuffer" });

  const buffer = Buffer.from(response.data);
  const mimeType = response.headers["content-type"] ?? "application/octet-stream";

  return uploadToR2(buffer, mimeType);
}
