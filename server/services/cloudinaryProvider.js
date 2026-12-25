const { config } = require("../config/env");

let client = null;

function getClient() {
  if (!client) {
    // Lazily require so local/test runs do not need Cloudinary configured.
    const cloudinary = require("cloudinary").v2;
    cloudinary.config({
      cloud_name: config.cloudinaryCloudName,
      api_key: config.cloudinaryApiKey,
      api_secret: config.cloudinaryApiSecret,
      secure: true
    });
    client = cloudinary;
  }
  return client;
}

function uploadResumeBuffer(buffer, { publicId }) {
  return new Promise((resolve, reject) => {
    const stream = getClient().uploader.upload_stream(
      {
        resource_type: "raw",
        type: "authenticated",
        folder: config.cloudinaryFolder,
        public_id: publicId,
        overwrite: true
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          publicId: result.public_id,
          url: result.secure_url || result.url || "",
          resourceType: result.resource_type || "raw"
        });
      }
    );
    stream.on("error", reject);
    stream.end(buffer);
  });
}

async function deleteResumeAsset(publicId) {
  if (!publicId) return;
  await getClient().uploader.destroy(publicId, {
    resource_type: "raw",
    type: "authenticated",
    invalidate: true
  });
}

function getSignedUrl(publicId) {
  return getClient().url(publicId, {
    resource_type: "raw",
    type: "authenticated",
    sign_url: true,
    secure: true
  });
}

async function fetchResumeBuffer(publicId) {
  const response = await fetch(getSignedUrl(publicId), { signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    const error = new Error(`Resume download failed with status ${response.status}.`);
    error.status = response.status;
    throw error;
  }
  return Buffer.from(await response.arrayBuffer());
}

module.exports = {
  uploadResumeBuffer,
  deleteResumeAsset,
  getSignedUrl,
  fetchResumeBuffer
};
