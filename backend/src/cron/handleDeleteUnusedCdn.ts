import cron from "node-cron";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function handleDeleteUnusedCdn() {
    cron.schedule("0 */24 * * *", async () => {
        console.log("[CLEANUP] checking for expired attachments...");

        const now = new Date();
        const expired = await prisma.attachmentsToBeDeleted.findMany({
            where: { delete_after: { lte: now } }
        });

        for (const file of expired) {
            try {
            await deleteFromR2(file.file_url);
            await prisma.attachmentsToBeDeleted.delete({ where: { id: file.id } });
            console.log("[CLEANUP] deleted:", file.file_url);
            } catch (err) {
            console.error("[CLEANUP ERROR]:", err);
            }
        }
    });
}

import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3";
import dotenv from "dotenv";
dotenv.config();

const r2 = new S3Client({
  region: "auto",
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY!,
    secretAccessKey: process.env.R2_SECRET_KEY!,
  },
});

export async function deleteFromR2(url: string) {
  const key = url.replace("https://cdn.yaply.chat/", ""); // strip URL to filename

  await r2.send(new DeleteObjectCommand({
    Bucket: process.env.R2_BUCKET!,
    Key: key
  }));
}

export default handleDeleteUnusedCdn;