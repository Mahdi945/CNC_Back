const mongoose = require('mongoose');
const { mongodbUri } = require('./env');

let connection = null;

/** Connects once and reuses the connection (also across serverless invocations). */
function connect() {
    if (!connection) {
        connection = mongoose
            .connect(mongodbUri, { serverSelectionTimeoutMS: 8000 })
            .then((m) => {
                const c = m.connection;
                console.log(`Connected to MongoDB: ${c.host}:${c.port}/${c.name}`);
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

/** GridFS bucket where request photos are stored (works locally and on serverless hosts). */
function photoBucket() {
    return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'photos' });
}

module.exports = { connect, photoBucket, mongoose };
