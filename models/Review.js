const mongoose = require('mongoose');
const C = require('./constants');

/**
 * A customer's review, left from the tracking page once their request is done (one per request).
 * New reviews wait for Mongi Bey's approval before they appear on the website.
 */
const reviewSchema = new mongoose.Schema(
    {
        request: { type: mongoose.Schema.Types.ObjectId, ref: 'Request', required: true, unique: true },
        trackingCode: { type: String, required: true },
        rating: { type: Number, required: true, min: 1, max: 5 },
        comment: { type: String, default: '' },
        name: { type: String, required: true }, // name shown on the website, chosen by the customer
        city: { type: String, default: '' }, // governorate of the request
        machineCategory: { type: String, default: '' },
        language: { type: String, enum: C.LANGUAGES, default: 'fr' },
        status: { type: String, enum: C.REVIEW_STATUSES, default: 'pending', index: true },
    },
    { timestamps: true }
);

reviewSchema.index({ status: 1, createdAt: -1 });

/** Fields shown on the website */
reviewSchema.methods.toPublic = function () {
    return {
        id: this._id,
        rating: this.rating,
        comment: this.comment,
        name: this.name,
        city: this.city,
        machineCategory: this.machineCategory,
        language: this.language,
        createdAt: this.createdAt,
    };
};

module.exports = mongoose.model('Review', reviewSchema);
