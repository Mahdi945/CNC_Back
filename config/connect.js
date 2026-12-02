// Import de Mongoose
const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cnc';

mongoose.connect(MONGODB_URI)
    .then(() => {
        console.log(`Connected to MongoDB: ${mongoose.connection.host}:${mongoose.connection.port}/${mongoose.connection.name}`);
    })
    .catch((error) => {
        console.error('Error connecting to MongoDB:', error.message);
    });

// Export de l'objet Mongoose pour utilisation dans d'autres parties de l'application
module.exports = mongoose;
