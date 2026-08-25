const path = require("path");
const fs = require("fs");
const multer = require("multer");

const cmsDir = path.join(__dirname, "../images/cms");
if (!fs.existsSync(cmsDir)) fs.mkdirSync(cmsDir, { recursive: true });

const IMAGE_EXT = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
const VIDEO_EXT = [".mp4", ".webm", ".mov"];
const IMAGE_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_MIME = ["video/mp4", "video/webm", "video/quicktime"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const allowed = [...IMAGE_EXT, ...VIDEO_EXT].includes(ext);
    const mimeOk = [...IMAGE_MIME, ...VIDEO_MIME].includes(file.mimetype);
    if (!allowed || !mimeOk) {
      return cb(new Error("Only jpg, jpeg, png, webp, gif, mp4, webm files are allowed"));
    }
    cb(null, true);
  },
});

function safeName(original) {
  const ext = path.extname(original || "").toLowerCase() || ".bin";
  const base = path
    .basename(original || "file", ext)
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .slice(0, 40) || "file";
  return `${Date.now()}_${base}${ext}`;
}

function mediaTypeFrom(file) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  return VIDEO_EXT.includes(ext) ? "video" : "image";
}

function saveBuffer(file) {
  const fileName = safeName(file.originalname);
  fs.writeFileSync(path.join(cmsDir, fileName), file.buffer);
  return {
    fileName,
    url: `/images/cms/${fileName}`,
    mediaType: mediaTypeFrom(file),
    mimeType: file.mimetype,
    fileSize: file.size,
    originalName: file.originalname,
  };
}

function absoluteMediaPath(fileName) {
  return path.join(cmsDir, fileName);
}

module.exports = {
  upload,
  saveBuffer,
  cmsDir,
  absoluteMediaPath,
  IMAGE_EXT,
};
