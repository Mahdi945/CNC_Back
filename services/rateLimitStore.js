const { mongoose } = require('../config/connect');

const COLLECTION = 'ratelimits';
let indexReady = null;

/**
 * express-rate-limit store kept in MongoDB, so limits hold across serverless instances
 * (an in-memory store is reset on every cold start and is not shared between instances).
 * One document per key and window; MongoDB deletes expired documents itself (TTL index).
 */
class MongoStore {
    /** @param {string} prefix distinguishes the limiters sharing the collection */
    constructor(prefix) {
        this.prefix = prefix;
        this.localKeys = false;
    }

    init(options) {
        this.windowMs = options.windowMs;
    }

    collection() {
        const col = mongoose.connection.db.collection(COLLECTION);
        indexReady ??= col.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => (indexReady = null));
        return col;
    }

    async increment(key) {
        const now = new Date();
        const reset = new Date(now.getTime() + this.windowMs);
        const live = { $gt: ['$expiresAt', now] };
        // Atomic: count up inside the current window, or start a new window if it has expired
        const doc = await this.collection().findOneAndUpdate(
            { _id: `${this.prefix}:${key}` },
            [
                {
                    $set: {
                        hits: { $cond: [live, { $add: ['$hits', 1] }, 1] },
                        expiresAt: { $cond: [live, '$expiresAt', reset] },
                    },
                },
            ],
            { upsert: true, returnDocument: 'after' }
        );
        return { totalHits: doc?.hits ?? 1, resetTime: doc?.expiresAt ?? reset };
    }

    async decrement(key) {
        await this.collection().updateOne({ _id: `${this.prefix}:${key}`, hits: { $gt: 0 } }, { $inc: { hits: -1 } });
    }

    async resetKey(key) {
        await this.collection().deleteOne({ _id: `${this.prefix}:${key}` });
    }
}

module.exports = { MongoStore };
