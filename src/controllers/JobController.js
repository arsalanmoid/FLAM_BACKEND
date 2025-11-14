const JobService = require('../services/JobService');

class JobController {
  constructor(jobService) {
    this.jobService = jobService;
  }

  async enqueue(jobData) {
    try {
      if (typeof jobData === 'string') {
        jobData = JSON.parse(jobData);
      }
      
      if (!jobData.command) {
        throw new Error('Job must have a command field');
      }

      const job = await this.jobService.enqueue(jobData);
      return {
        success: true,
        job: job.toJSON()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async list(state = null) {
    try {
      let jobs;
      if (state) {
        jobs = await this.jobService.getJobsByState(state);
      } else {
        jobs = await this.jobService.getAllJobs();
      }
      
      return {
        success: true,
        jobs: jobs.map(job => job.toJSON()),
        count: jobs.length
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getJob(jobId) {
    try {
      const job = await this.jobService.getJob(jobId);
      if (!job) {
        return {
          success: false,
          error: `Job ${jobId} not found`
        };
      }
      return {
        success: true,
        job: job.toJSON()
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = JobController;

