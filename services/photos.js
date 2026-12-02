const { Readable } = require('stream');
const { photoBucket, mongoose } = require('../config/connect');

/** Stores uploaded photos in GridFS and returns their descriptors. */
async function savePhotos(files = [], trackingCode) {
    const bucket = photoBucket();
    const saved = [];
    for (const file of files) {
        const filename = `${trackingCode}-${saved.length + 1}-${file.originalname}`.slice(0, 180);
        const stream = bucket.openUploadStream(filename, { metadata: { contentType: file.mimetype, trackingCode } });
        await new Promise((resolve, reject) => {
            Readable.from(file.buffer).pipe(stream).on('finish', resolve).on('error', reject);
        });
        saved.push({ fileId: stream.id, filename, contentType: file.mimetype, size: file.size });
    }
    return saved;
}

function openPhoto(fileId) {
    return photoBucket().openDownloadStream(new mongoose.Types.ObjectId(fileId));
}

async function deletePhotos(photos = []) {
    const bucket = photoBucket();
    await Promise.all(photos.map((p) => bucket.delete(p.fileId).catch(() => {})));
}

module.exports = { savePhotos, openPhoto, deletePhotos };
