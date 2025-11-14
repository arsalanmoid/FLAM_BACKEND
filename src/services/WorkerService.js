class WorkerService {
  constructor(jobService, onJobComplete = null) {
    this.jobService = jobService;
    this.workers = new Map();
    this.running = false;
    this.onJobComplete = onJobComplete;
  }

  generateWorkerId() {
    // Simple ID generation
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 9);
    return `worker-${timestamp}-${random}`;
  }

  async startWorker(workerId = null) {
    if (!workerId) {
      workerId = this.generateWorkerId();
    }

    if (this.workers.has(workerId)) {
      throw new Error(`Worker ${workerId} is already running`);
    }

    const worker = {
      id: workerId,
      running: true,
      currentJob: null,
      processedCount: 0,
      failedCount: 0
    };

    this.workers.set(workerId, worker);
    this.running = true;

    // Start worker loop
    this.runWorkerLoop(worker);

    return workerId;
  }

  async runWorkerLoop(worker) {
    while (worker.running && this.running) {
      try {
        const job = await this.jobService.getNextPendingJob(worker.id);
        
        if (job) {
          worker.currentJob = job;
          const result = await this.jobService.processJob(job, worker.id);
          
          if (result.success) {
            worker.processedCount++;
          } else {
            worker.failedCount++;
            if (result.movedToDLQ) {
              worker.failedCount++;
            }
          }

          if (this.onJobComplete) {
            this.onJobComplete(job, result);
          }

          worker.currentJob = null;
        } else {
          // No jobs available, wait a bit
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      } catch (error) {
        console.error(`Worker ${worker.id} error:`, error.message);
        worker.currentJob = null;
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }

    this.workers.delete(worker.id);
  }

  async stopWorker(workerId) {
    if (!this.workers.has(workerId)) {
      throw new Error(`Worker ${workerId} is not running`);
    }

    const worker = this.workers.get(workerId);
    
    // Wait for current job to complete
    while (worker.currentJob) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    worker.running = false;
    this.workers.delete(workerId);

    return true;
  }

  async stopAllWorkers() {
    const workerIds = Array.from(this.workers.keys());
    
    // Signal all workers to stop
    this.running = false;
    this.workers.forEach(worker => {
      worker.running = false;
    });

    // Wait for all workers to finish current jobs
    let maxWait = 30000; // 30 seconds max wait
    const startTime = Date.now();
    
    while (this.workers.size > 0 && (Date.now() - startTime) < maxWait) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // Force remove any remaining workers
    this.workers.clear();

    return true;
  }

  getWorker(workerId) {
    return this.workers.get(workerId) || null;
  }

  getAllWorkers() {
    return Array.from(this.workers.values());
  }

  getWorkerCount() {
    return this.workers.size;
  }

  isRunning() {
    return this.running;
  }
}

module.exports = WorkerService;

