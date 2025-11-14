const chalk = require('chalk');

class CLIView {
  static success(message) {
    console.log(chalk.green('✓'), message);
  }

  static error(message) {
    console.error(chalk.red('✗'), message);
  }

  static info(message) {
    console.log(chalk.blue('ℹ'), message);
  }

  static displayJob(job) {
    const stateColors = {
      pending: chalk.yellow,
      processing: chalk.blue,
      completed: chalk.green,
      failed: chalk.red,
      dead: chalk.gray
    };

    const color = stateColors[job.state] || chalk.white;
    
    console.log(chalk.bold(`Job ID: ${job.id}`));
    console.log(`  Command: ${job.command}`);
    console.log(`  State: ${color(job.state)}`);
    console.log(`  Attempts: ${job.attempts}/${job.max_retries}`);
    console.log(`  Created: ${job.created_at}`);
    console.log(`  Updated: ${job.updated_at}`);
    if (job.error) {
      console.log(`  Error: ${chalk.red(job.error)}`);
    }
    if (job.run_at) {
      console.log(`  Scheduled: ${job.run_at}`);
    }
    console.log('');
  }

  static displayJobs(jobs) {
    if (jobs.length === 0) {
      console.log(chalk.gray('No jobs found'));
      return;
    }

    jobs.forEach(job => this.displayJob(job));
    console.log(chalk.bold(`Total: ${jobs.length} job(s)`));
  }

  static displayStatus(status) {
    console.log(chalk.bold('\n=== Job Queue Status ===\n'));
    
    console.log(chalk.bold('Jobs:'));
    const stateColors = {
      pending: chalk.yellow,
      processing: chalk.blue,
      completed: chalk.green,
      failed: chalk.red,
      dead: chalk.gray
    };

    Object.entries(status.jobs).forEach(([state, count]) => {
      if (state !== 'total') {
        const color = stateColors[state] || chalk.white;
        console.log(`  ${color(state)}: ${count}`);
      }
    });
    console.log(`  ${chalk.bold('total')}: ${status.jobs.total}`);

    console.log(chalk.bold('\nWorkers:'));
    console.log(`  Active: ${status.workers.active}`);
    
    if (status.workers.list.length > 0) {
      status.workers.list.forEach(worker => {
        console.log(chalk.bold(`\n  Worker ${worker.id}:`));
        console.log(`    Current Job: ${worker.currentJob || 'None'}`);
        console.log(`    Processed: ${worker.processedCount}`);
        console.log(`    Failed: ${worker.failedCount}`);
      });
    }
    console.log('');
  }

  static displayWorkers(workers) {
    console.log(chalk.bold('\n=== Workers ===\n'));
    
    if (workers.length === 0) {
      console.log(chalk.gray('No workers running'));
      return;
    }

    workers.forEach(worker => {
      console.log(chalk.bold(`Worker ${worker.id}:`));
      console.log(`  Status: ${worker.running ? chalk.green('Running') : chalk.red('Stopped')}`);
      console.log(`  Current Job: ${worker.currentJob || 'None'}`);
      console.log(`  Processed: ${worker.processedCount}`);
      console.log(`  Failed: ${worker.failedCount}`);
      console.log('');
    });
  }

  static displayConfig(config) {
    console.log(chalk.bold('\n=== Configuration ===\n'));
    console.log(`Max Retries: ${config.max_retries}`);
    console.log(`Backoff Base: ${config.backoff_base}`);
    console.log('');
  }

  static displayMessage(message, type = 'info') {
    switch (type) {
      case 'success':
        this.success(message);
        break;
      case 'error':
        this.error(message);
        break;
      default:
        this.info(message);
    }
  }

  static displayResult(result) {
    if (result.success) {
      if (result.message) {
        this.success(result.message);
      }
      if (result.job) {
        this.displayJob(result.job);
      }
      if (result.jobs) {
        this.displayJobs(result.jobs);
      }
      if (result.config) {
        this.displayConfig(result.config);
      }
      if (result.workers) {
        this.displayWorkers(result.workers);
      }
      if (result.status) {
        this.displayStatus(result);
      }
    } else {
      this.error(result.error || 'Operation failed');
    }
  }
}

module.exports = CLIView;

