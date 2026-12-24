const { existsSync } = require('node:fs');

const LOCAL_FILE = './google-services.json';

module.exports = ({ config }) => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON ?? (existsSync(LOCAL_FILE) ? LOCAL_FILE : undefined);
  return {
    ...config,
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
  };
};
