const JobService = require('../services/JobService');

class DLQController {
  constructor(jobService) {
    this.jobService = jobService;
  }

  async list() {
    try {
      const jobs = await this.jobService.getDLQJobs();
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

  async retry(jobId) {
    try {
      const job = await this.jobService.retryDLQJob(jobId);
      return {
        success: true,
        job: job.toJSON(),
        message: `Job ${jobId} moved back to queue for retry`
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = DLQController;

