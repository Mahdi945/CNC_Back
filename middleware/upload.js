const multer = require('multer');

const MAX_FILES = 5;
const MAX_SIZE = 8 * 1024 * 1024; // 8 MB per photo
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { files: MAX_FILES, fileSize: MAX_SIZE, fields: 40, fieldSize: 20 * 1024 },
    fileFilter: (req, file, cb) => {
        if (ALLOWED.includes(file.mimetype)) return cb(null, true);
        const err = new Error('Only photos (JPG, PNG, WEBP, HEIC) are allowed');
        err.status = 400;
        cb(err);
    },
});

/** Parses up to 5 photos in the "photos" field and turns upload errors into 400 responses. */
function photos(req, res, next) {
    upload.array('photos', MAX_FILES)(req, res, (err) => {
        if (!err) return next();
        const message =
            err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 8 MB or less'
            : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? `At most ${MAX_FILES} photos`
            : err.message;
        res.status(err.status || 400).json({ error: message });
    });
}

module.exports = { photos };
