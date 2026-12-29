// TODO: send every file in web/ to the website's S3 bucket, so the page can be opened from the bucket.
//   - PutObjectCommand from @aws-sdk/client-s3 (already in package.json), one call per file
//   - every file needs the right ContentType (text/html, text/css, text/javascript):
//     without it the browser downloads index.html instead of showing it
//   - MiniStack wants the bucket name in the path: new S3Client({ forcePathStyle: true })
//   - at the end, print the address of the page, with ?api=<the API's URL> (see npm run url)
// Run it with: ./bin/npm run upload

import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const bucketName = process.env.MINISTACK_BUCKET;
if (!bucketName) {
  console.error("Dodaj MINISTACK_BUCKET=<ime bucket-a> u .env");
  process.exit(1);
}

const s3 = new S3Client({ forcePathStyle: true });

const uploadFile = async (filePath, key) => {
  const fileContent = readFileSync(filePath);
  const contentType = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "text/javascript",
  }[path.extname(filePath)] || "application/octet-stream";

  const params = {
    Bucket: bucketName,
    Key: key,
    Body: fileContent,
    ContentType: contentType,
  };

  try {
    await s3.send(new PutObjectCommand(params));
    console.log(`Uploaded ${key} to bucket ${bucketName}`);
  } catch (err) {
    console.error(`Error uploading ${key}:`, err);
  }
};

const uploadDirectory = async (dirPath, prefix = "") => {
  const files = readdirSync(dirPath);
  for (const file of files) {
    const fullPath = path.join(dirPath, file);
    const key = prefix ? `${prefix}/${file}` : file;
    if (statSync(fullPath).isDirectory()) {
      await uploadDirectory(fullPath, key);
    } else {
      await uploadFile(fullPath, key);
    }
  }
};

(async () => {
  await uploadDirectory(path.join(__dirname, "../web"));
  console.log(`Upload complete. Access your site at: http://ev-chargers-web-local.s3-website.localhost.localstack.cloud:4566/?api=http://91dc62d0.execute-api.localhost:4566`);
})();   


//console.log("TODO: scripts/upload-web.js is not written yet");
