class Config {
  constructor(data = {}) {
    this.max_retries = data.max_retries || 3;
    this.backoff_base = data.backoff_base || 2;
    this.storage_path = data.storage_path || './data/jobs.json';
    this.config_path = data.config_path || './config/default.json';
  }

  toJSON() {
    return {
      max_retries: this.max_retries,
      backoff_base: this.backoff_base,
      storage_path: this.storage_path,
      config_path: this.config_path
    };
  }

  static fromJSON(data) {
    return new Config(data);
  }
}

module.exports = Config;

