const fs = require('fs').promises;
const path = require('path');
const Job = require('../models/Job');
const Config = require('../models/Config');

class StorageService {
  constructor(storagePath, configPath) {
    this.storagePath = storagePath;
    this.configPath = configPath;
    this.lockFile = path.join(path.dirname(storagePath), '.lock');
    this.lockHandle = null;
  }

  async ensureDirectories() {
    const storageDir = path.dirname(this.storagePath);
    const configDir = path.dirname(this.configPath);
    
    try {
      await fs.mkdir(storageDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
    
    try {
      await fs.mkdir(configDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
  }

  async acquireLock(timeout = 5000) {
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      try {
        const handle = await fs.open(this.lockFile, 'wx');
        this.lockHandle = handle;
        return true;
      } catch (error) {
        if (error.code !== 'EEXIST') {
          throw error;
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    throw new Error('Failed to acquire lock');
  }

  async releaseLock() {
    if (this.lockHandle) {
      await this.lockHandle.close();
      this.lockHandle = null;
      try {
        await fs.unlink(this.lockFile);
      } catch (error) {
        // Lock file might already be deleted
      }
    }
  }

  async loadJobs() {
    await this.ensureDirectories();
    try {
      const data = await fs.readFile(this.storagePath, 'utf8');
      const jobsData = JSON.parse(data);
      return jobsData.map(jobData => Job.fromJSON(jobData));
    } catch (error) {
      if (error.code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  async saveJobs(jobs) {
    await this.ensureDirectories();
    // Ensure the data directory exists before writing
    const storageDir = path.dirname(this.storagePath);
    try {
      await fs.mkdir(storageDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
    await this.acquireLock();
    try {
      const jobsData = jobs.map(job => job.toJSON());
      await fs.writeFile(this.storagePath, JSON.stringify(jobsData, null, 2), 'utf8');
    } finally {
      await this.releaseLock();
    }
  }

  async loadConfig() {
    await this.ensureDirectories();
    try {
      const data = await fs.readFile(this.configPath, 'utf8');
      const configData = JSON.parse(data);
      return Config.fromJSON(configData);
    } catch (error) {
      if (error.code === 'ENOENT') {
        const defaultConfig = new Config({
          storage_path: this.storagePath,
          config_path: this.configPath
        });
        await this.saveConfig(defaultConfig);
        return defaultConfig;
      }
      throw error;
    }
  }

  async saveConfig(config) {
    await this.ensureDirectories();
    // Ensure the config directory exists before writing
    const configDir = path.dirname(this.configPath);
    try {
      await fs.mkdir(configDir, { recursive: true });
    } catch (error) {
      if (error.code !== 'EEXIST') {
        throw error;
      }
    }
    const configData = config.toJSON();
    await fs.writeFile(this.configPath, JSON.stringify(configData, null, 2), 'utf8');
  }

  async getJobById(jobId) {
    const jobs = await this.loadJobs();
    return jobs.find(job => job.id === jobId) || null;
  }

  async addJob(job) {
    const jobs = await this.loadJobs();
    const existingIndex = jobs.findIndex(j => j.id === job.id);
    if (existingIndex >= 0) {
      jobs[existingIndex] = job;
    } else {
      jobs.push(job);
    }
    await this.saveJobs(jobs);
  }

  async updateJob(job) {
    await this.addJob(job);
  }

  async getJobsByState(state) {
    const jobs = await this.loadJobs();
    return jobs.filter(job => job.state === state);
  }

  async getAllJobs() {
    return await this.loadJobs();
  }
}

module.exports = StorageService;

