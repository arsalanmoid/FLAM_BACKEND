const StorageService = require('../services/StorageService');

class ConfigController {
  constructor(storageService) {
    this.storage = storageService;
  }

  async get() {
    try {
      const config = await this.storage.loadConfig();
      return {
        success: true,
        config: config.toJSON()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async set(key, value) {
    try {
      const config = await this.storage.loadConfig();
      
      // Parse value if it's a number
      let parsedValue = value;
      if (!isNaN(value) && value !== '') {
        parsedValue = Number(value);
      }
      
      if (key === 'max-retries' || key === 'max_retries') {
        config.max_retries = parsedValue;
      } else if (key === 'backoff-base' || key === 'backoff_base') {
        config.backoff_base = parsedValue;
      } else {
        throw new Error(`Unknown config key: ${key}`);
      }
      
      await this.storage.saveConfig(config);
      
      return {
        success: true,
        config: config.toJSON(),
        message: `Configuration ${key} set to ${parsedValue}`
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = ConfigController;

