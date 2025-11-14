const { spawn } = require('child_process');

class ExecutionService {
  constructor() {
    this.activeExecutions = new Map();
  }

  async executeCommand(command, jobId, timeout = 30000) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      // Parse command and arguments
      const parts = command.trim().split(/\s+/);
      const cmd = parts[0];
      const args = parts.slice(1);

      const childProcess = spawn(cmd, args, {
        shell: true,
        stdio: 'pipe'
      });

      let output = '';
      let errorOutput = '';

      childProcess.stdout.on('data', (data) => {
        output += data.toString();
      });

      childProcess.stderr.on('data', (data) => {
        errorOutput += data.toString();
      });

      const timeoutId = setTimeout(() => {
        childProcess.kill('SIGTERM');
        this.activeExecutions.delete(jobId);
        reject(new Error(`Job execution timeout after ${timeout}ms`));
      }, timeout);

      childProcess.on('exit', (code, signal) => {
        clearTimeout(timeoutId);
        this.activeExecutions.delete(jobId);
        
        const executionTime = Date.now() - startTime;
        const result = {
          exitCode: code,
          signal,
          output: output.trim(),
          errorOutput: errorOutput.trim(),
          executionTime
        };

        if (code === 0) {
          resolve(result);
        } else {
          const error = new Error(`Command failed with exit code ${code}`);
          error.result = result;
          reject(error);
        }
      });

      childProcess.on('error', (error) => {
        clearTimeout(timeoutId);
        this.activeExecutions.delete(jobId);
        reject(error);
      });

      this.activeExecutions.set(jobId, {
        process: childProcess,
        startTime
      });
    });
  }

  killJob(jobId) {
    const execution = this.activeExecutions.get(jobId);
    if (execution && execution.process) {
      execution.process.kill('SIGTERM');
      this.activeExecutions.delete(jobId);
    }
  }

  getActiveJobIds() {
    return Array.from(this.activeExecutions.keys());
  }
}

module.exports = ExecutionService;

