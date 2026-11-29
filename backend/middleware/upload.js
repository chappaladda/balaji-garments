const multer = require('multer');
const path = require('path');
const fs = require('fs');
const config = require('../config');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (!fs.existsSync(config.UPLOAD_DIR)) {
      fs.mkdirSync(config.UPLOAD_DIR, { recursive: true });
    }
    cb(null, config.UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname) || '.jpg';
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

function saveBase64Image(base64Data, prefix = 'selfie') {
  if (!base64Data) return null;
  
  // Extract base64 payload if data URL format
  const matches = base64Data.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
  let ext = 'jpg';
  let buffer;
  
  if (matches && matches.length === 3) {
    ext = matches[1].replace('jpeg', 'jpg');
    buffer = Buffer.from(matches[2], 'base64');
  } else {
    buffer = Buffer.from(base64Data, 'base64');
  }

  const filename = `${prefix}-${Date.now()}-${Math.round(Math.random() * 1E6)}.${ext}`;
  const filepath = path.resolve(config.UPLOAD_DIR, filename);
  fs.writeFileSync(filepath, buffer);
  return `/uploads/${filename}`;
}

module.exports = {
  upload,
  saveBase64Image
};
