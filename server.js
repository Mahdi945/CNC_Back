const app = require('./app');
const { port } = require('./config/env');
const { connect } = require('./config/connect');

// Run locally with `npm start`; on Vercel the exported app is used as the handler.
if (require.main === module) {
    connect().catch(() => {});
    app.listen(port, () => console.log(`Server running on http://localhost:${port}`));
}

module.exports = app;
