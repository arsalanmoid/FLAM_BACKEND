const StorageService = require('./StorageService');
const ExecutionService = require('./ExecutionService');
const Job = require('../models/Job');

class JobService {
  constructor(storageService, executionService, config) {
    this.storage = storageService;
    this.execution = executionService;
    this.config = config;
  }

  async enqueue(jobData) {
    const job = new Job({
      ...jobData,
      max_retries: jobData.max_retries || this.config.max_retries
    });
    await this.storage.addJob(job);
    return job;
  }

  async getJob(jobId) {
    return await this.storage.getJobById(jobId);
  }

  async getJobsByState(state) {
    return await this.storage.getJobsByState(state);
  }

  async getAllJobs() {
    return await this.storage.getAllJobs();
  }

  calculateBackoffDelay(attempts, base = null) {
    const backoffBase = base || this.config.backoff_base;
    return Math.pow(backoffBase, attempts) * 1000; // Convert to milliseconds
  }

  async processJob(job, workerId) {
    // Update job state to processing
    job.updateState('processing');
    job.worker_id = workerId;
    await this.storage.updateJob(job);

    try {
      // Execute the command
      const result = await this.execution.executeCommand(job.command, job.id);
      
      // Job completed successfully
      job.updateState('completed');
      await this.storage.updateJob(job);
      return { success: true, result };
    } catch (error) {
      job.incrementAttempts();
      
      if (job.canRetry()) {
        // Schedule retry with exponential backoff
        const delay = this.calculateBackoffDelay(job.attempts);
        const runAt = new Date(Date.now() + delay);
        job.run_at = runAt.toISOString();
        job.updateState('failed', error.message);
        await this.storage.updateJob(job);
        return { success: false, retry: true, delay, error: error.message };
      } else {
        // Move to DLQ
        job.updateState('dead', error.message);
        await this.storage.updateJob(job);
        return { success: false, retry: false, movedToDLQ: true, error: error.message };
      }
    }
  }

  async getNextPendingJob(workerId) {
    const jobs = await this.storage.getAllJobs();
    
    const now = new Date();
    const pendingJob = jobs.find(job => {
      if (job.state !== 'pending' && job.state !== 'failed') {
        return false;
      }
      
      // If job has a run_at time, check if it's time to run it
      if (job.run_at) {
        return new Date(job.run_at) <= now;
      }
      
      return job.state === 'pending';
    });

    if (pendingJob) {
      // Mark as processing immediately to prevent other workers from picking it up
      pendingJob.updateState('processing');
      pendingJob.worker_id = workerId;
      // Clear run_at when job is picked up
      if (pendingJob.run_at) {
        pendingJob.run_at = null;
      }
      await this.storage.updateJob(pendingJob);
      return pendingJob;
    }

    return null;
  }

  async getStatusSummary() {
    const jobs = await this.storage.getAllJobs();
    
    const summary = {
      pending: 0,
      processing: 0,
      completed: 0,
      failed: 0,
      dead: 0,
      total: jobs.length
    };

    jobs.forEach(job => {
      if (summary[job.state] !== undefined) {
        summary[job.state]++;
      }
    });

    return summary;
  }

  async getDLQJobs() {
    return await this.storage.getJobsByState('dead');
  }

  async retryDLQJob(jobId) {
    const job = await this.storage.getJobById(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }
    if (job.state !== 'dead') {
      throw new Error(`Job ${jobId} is not in DLQ`);
    }
    
    job.state = 'pending';
    job.attempts = 0;
    job.error = null;
    job.run_at = null;
    job.worker_id = null;
    job.updated_at = new Date().toISOString();
    
    await this.storage.updateJob(job);
    return job;
  }
}

module.exports = JobService;

