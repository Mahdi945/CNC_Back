const mongoose = require('mongoose');
const { mongodbUri } = require('./env');

let connection = null;

/** Connects once and reuses the connection (also across serverless invocations). */
function connect() {
    if (!connection) {
        connection = mongoose
            .connect(mongodbUri, { serverSelectionTimeoutMS: 8000 })
            .then(async (m) => {
                const c = m.connection;
                console.log(`Connected to MongoDB: ${c.host}:${c.port}/${c.name}`);
                await startNewRequests(c.db);
                return m;
            })
            .catch((error) => {
                connection = null;
                console.error('Error connecting to MongoDB:', error.message);
                throw error;
            });
    }
    return connection;
}

/**
 * Requests now start "in progress". Those still "new" from before are moved there once (no e-mail to the customer);
 * afterwards this finds nothing. A failure is only logged: the site keeps working.
 */
async function startNewRequests(db) {
    try {
        const { modifiedCount } = await db
            .collection('requests')
            .updateMany({ status: 'new' }, { $set: { status: 'in_progress' }, $push: { history: { status: 'in_progress', note: '', at: new Date() } } });
        if (modifiedCount) console.log(`${modifiedCount} request(s) moved from "new" to "in progress"`);
    } catch (error) {
        console.error('Could not move the "new" requests to "in progress":', error.message);
    }
}

/** GridFS bucket where request photos are stored (works locally and on serverless hosts). */
function photoBucket() {
    return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'photos' });
}

module.exports = { connect, photoBucket, mongoose };
