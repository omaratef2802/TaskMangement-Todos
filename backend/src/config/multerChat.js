const multer = require("multer");
const ApiError = require("../utils/ApiError");

const allowedMimeTypes = [
  "image/jpeg", "image/png", "image/webp", "application/pdf",
  "text/plain", "text/csv", "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/zip",
];

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => {
    if (!allowedMimeTypes.includes(file.mimetype)) {
      return cb(new ApiError(400, "This chat attachment type is not allowed"));
    }
    cb(null, true);
  },
});
