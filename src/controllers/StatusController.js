const JobService = require('../services/JobService');
const WorkerService = require('../services/WorkerService');

class StatusController {
  constructor(jobService, workerService) {
    this.jobService = jobService;
    this.workerService = workerService;
  }

  async getStatus() {
    try {
      const jobSummary = await this.jobService.getStatusSummary();
      const workers = this.workerService.getAllWorkers();
      
      return {
        success: true,
        jobs: jobSummary,
        workers: {
          active: workers.length,
          list: workers.map(worker => ({
            id: worker.id,
            currentJob: worker.currentJob ? worker.currentJob.id : null,
            processedCount: worker.processedCount,
            failedCount: worker.failedCount
          }))
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = StatusController;

