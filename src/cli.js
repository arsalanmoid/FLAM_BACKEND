#!/usr/bin/env node

const { Command } = require('commander');
const path = require('path');
const StorageService = require('./services/StorageService');
const ExecutionService = require('./services/ExecutionService');
const JobService = require('./services/JobService');
const WorkerService = require('./services/WorkerService');
const JobController = require('./controllers/JobController');
const WorkerController = require('./controllers/WorkerController');
const StatusController = require('./controllers/StatusController');
const DLQController = require('./controllers/DLQController');
const ConfigController = require('./controllers/ConfigController');
const CLIView = require('./views/CLIView');

// Initialize services
const storagePath = path.join(process.cwd(), 'data', 'jobs.json');
const configPath = path.join(process.cwd(), 'config', 'default.json');

const storageService = new StorageService(storagePath, configPath);
const executionService = new ExecutionService();

// Initialize config
let config = null;
let jobService = null;
let workerService = null;

async function initializeServices() {
  config = await storageService.loadConfig();
  jobService = new JobService(storageService, executionService, config);
  
  // Setup worker service with job completion callback
  workerService = new WorkerService(jobService);
  
  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nShutting down gracefully...');
    await workerService.stopAllWorkers();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\nShutting down gracefully...');
    await workerService.stopAllWorkers();
    process.exit(0);
  });

  return { config, jobService, workerService };
}

// Initialize controllers
let jobController, workerController, statusController, dlqController, configController;

async function initializeControllers() {
  const services = await initializeServices();
  jobController = new JobController(services.jobService);
  workerController = new WorkerController(services.workerService);
  statusController = new StatusController(services.jobService, services.workerService);
  dlqController = new DLQController(services.jobService);
  configController = new ConfigController(storageService);
}

// CLI Commands
const program = new Command();

program
  .name('queuectl')
  .description('CLI-based background job queue system')
  .version('1.0.0');

// Enqueue command
program
  .command('enqueue')
  .description('Add a new job to the queue')
  .argument('<job-json>', 'Job JSON string or file path')
  .action(async (jobJson) => {
    try {
      await initializeControllers();
      // Try to parse as JSON string, if it fails, try reading as file
      let jobData;
      try {
        jobData = JSON.parse(jobJson);
      } catch (e) {
        // Try reading as file path
        const fs = require('fs').promises;
        const content = await fs.readFile(jobJson, 'utf8');
        jobData = JSON.parse(content);
      }
      
      const result = await jobController.enqueue(jobData);
      CLIView.displayResult(result);
    } catch (error) {
      CLIView.error(`Failed to enqueue job: ${error.message}`);
      if (error.stack) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

// Worker commands
const workerCmd = program
  .command('worker')
  .description('Manage worker processes');

workerCmd
  .command('start')
  .description('Start one or more workers')
  .option('-c, --count <number>', 'Number of workers to start', '1')
  .action(async (options) => {
    await initializeControllers();
    const count = parseInt(options.count, 10);
    if (isNaN(count) || count < 1) {
      CLIView.error('Count must be a positive number');
      process.exit(1);
    }
    const result = await workerController.start(count);
    CLIView.displayResult(result);
    if (result.success) {
      CLIView.success(`Started ${result.count} worker(s)`);
      CLIView.info('Workers are running. Press Ctrl+C to stop.');
      // Keep process alive
      process.stdin.resume();
      // Don't exit, keep workers running
      return;
    } else {
      process.exit(1);
    }
  });

workerCmd
  .command('stop')
  .description('Stop running workers gracefully')
  .action(async () => {
    await initializeControllers();
    const result = await workerController.stop();
    CLIView.displayResult(result);
    process.exit(0);
  });

// Status command
program
  .command('status')
  .description('Show summary of all job states & active workers')
  .action(async () => {
    await initializeControllers();
    const result = await statusController.getStatus();
    if (result.success) {
      CLIView.displayStatus({
        jobs: result.jobs,
        workers: result.workers
      });
    } else {
      CLIView.error(result.error);
      process.exit(1);
    }
  });

// List command
program
  .command('list')
  .description('List jobs by state')
  .option('-s, --state <state>', 'Filter by state (pending, processing, completed, failed, dead)')
  .action(async (options) => {
    await initializeControllers();
    const result = await jobController.list(options.state);
    CLIView.displayResult(result);
  });

// DLQ commands
const dlqCmd = program
  .command('dlq')
  .description('Dead Letter Queue operations');

dlqCmd
  .command('list')
  .description('View DLQ jobs')
  .action(async () => {
    await initializeControllers();
    const result = await dlqController.list();
    CLIView.displayResult(result);
  });

dlqCmd
  .command('retry')
  .description('Retry a DLQ job')
  .argument('<job-id>', 'Job ID to retry')
  .action(async (jobId) => {
    await initializeControllers();
    const result = await dlqController.retry(jobId);
    CLIView.displayResult(result);
  });

// Config commands
const configCmd = program
  .command('config')
  .description('Manage configuration');

configCmd
  .command('get')
  .description('Show current configuration')
  .action(async () => {
    await initializeControllers();
    const result = await configController.get();
    CLIView.displayResult(result);
  });

configCmd
  .command('set')
  .description('Set configuration value')
  .argument('<key>', 'Configuration key (max-retries, backoff-base)')
  .argument('<value>', 'Configuration value')
  .action(async (key, value) => {
    await initializeControllers();
    const result = await configController.set(key, value);
    CLIView.displayResult(result);
    // Reload job service with new config
    const newConfig = await storageService.loadConfig();
    jobService = new JobService(storageService, executionService, newConfig);
    workerService = new WorkerService(jobService);
  });

// Parse command line arguments
program.parse();

