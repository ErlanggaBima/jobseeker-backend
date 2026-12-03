const multer = require('multer');

const MAX_UPLOAD_SIZE = 2 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_SIZE,
  },
});

const uploadSingleCv = upload.single('cv');
const uploadSingleLogo = upload.single('logo');

module.exports = {
  uploadSingleCv,
  uploadSingleLogo,
};
