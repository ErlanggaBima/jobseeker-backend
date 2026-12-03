const env = require('./config/env');
const app = require('./app');
const FileStorageUtility = require('./services/utility/FileStorageUtility');

FileStorageUtility.ensureDirectories();

app.listen(env.PORT, () => {
  console.log(`CareerFlow Backend running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});
