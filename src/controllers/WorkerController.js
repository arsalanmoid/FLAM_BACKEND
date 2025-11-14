const WorkerService = require('../services/WorkerService');

class WorkerController {
  constructor(workerService) {
    this.workerService = workerService;
  }

  async start(count = 1) {
    try {
      const workerIds = [];
      for (let i = 0; i < count; i++) {
        const workerId = await this.workerService.startWorker();
        workerIds.push(workerId);
      }
      
      return {
        success: true,
        workerIds,
        count: workerIds.length
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async stop() {
    try {
      await this.workerService.stopAllWorkers();
      return {
        success: true,
        message: 'All workers stopped'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getWorkers() {
    try {
      const workers = this.workerService.getAllWorkers();
      return {
        success: true,
        workers: workers.map(worker => ({
          id: worker.id,
          running: worker.running,
          currentJob: worker.currentJob ? worker.currentJob.id : null,
          processedCount: worker.processedCount,
          failedCount: worker.failedCount
        })),
        count: workers.length
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }
}

module.exports = WorkerController;

