import cloudinary from "../config/cloudinary.js";

export const uploadToCloudinary = (buffer, options = {}) => {
  return new Promise((resolve, reject) => {
    if (!buffer || !Buffer.isBuffer(buffer)) {
      return reject(new Error("Valid file buffer is required"));
    }

    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "meetflow",
        resource_type: "auto",
        ...options,
      },
      (error, result) => {
        if (error) reject(error);
        else resolve(result);
      }
    );

    stream.end(buffer);
  });
};

export const deleteFromCloudinary = async (publicId) => {
  if (!publicId) {
    throw new Error("Cloudinary public ID is required");
  }

  return cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
  });
};