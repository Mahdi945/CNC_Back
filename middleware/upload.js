const multer = require('multer');

const MAX_FILES = 5;
// Vercel refuses request bodies over 4.5 MB: the website shrinks photos before sending them,
// and these limits keep every upload under that ceiling (with room for the text fields).
const MAX_SIZE = 4 * 1024 * 1024; // per photo
const MAX_TOTAL = 4 * 1024 * 1024; // all photos together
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

/** Parses up to 5 photos in the "photos" field and turns upload errors into 400/413 responses. */
function photos(req, res, next) {
    upload.array('photos', MAX_FILES)(req, res, (err) => {
        if (err) {
            const tooLarge = err.code === 'LIMIT_FILE_SIZE';
            const message = tooLarge
                ? 'Each photo must be 4 MB or less'
                : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
                  ? `At most ${MAX_FILES} photos`
                  : err.message;
            return res.status(tooLarge ? 413 : err.status || 400).json({ error: message });
        }
        const total = (req.files || []).reduce((sum, f) => sum + f.size, 0);
        if (total > MAX_TOTAL) return res.status(413).json({ error: 'Photos are too large (4 MB in total at most)' });
        next();
    });
}

/** Bots fill the hidden "website" field: answer as if all went well and store nothing. */
function dropBots(req, res, next) {
    if (req.body?.website) return res.status(201).json({ trackingCode: 'CNC-OK' });
    next();
}

module.exports = { photos, dropBots, MAX_FILES };
