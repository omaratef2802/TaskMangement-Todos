const cloudinary = require("../config/cloudinary");
const { randomUUID } = require("crypto");

module.exports = (file, conversationId) => new Promise((resolve, reject) => {
  const isImage = file.mimetype.startsWith("image/");
  const resourceType = isImage ? "image" : "raw";
  const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
  const stream = cloudinary.uploader.upload_stream({
    folder: `taskflow/chat/${conversationId}`,
    public_id: `${randomUUID()}-${safeName}`,
    resource_type: resourceType,
    type: "upload",
  }, (error, result) => {
    if (error) return reject(error);
    resolve({
      publicId: result.public_id,
      url: result.secure_url,
      name: file.originalname,
      mimeType: file.mimetype,
      size: result.bytes,
      resourceType,
    });
  });
  stream.end(file.buffer);
});
