# queuectl - CLI-based Background Job Queue System

A production-grade Node.js CLI tool for managing background jobs with worker processes, automatic retries using exponential backoff, and a Dead Letter Queue (DLQ) for permanently failed jobs.

## Features

- ✅ **Job Enqueueing**: Add jobs to the queue with JSON specification
- ✅ **Multiple Workers**: Run multiple worker processes in parallel
- ✅ **Automatic Retries**: Failed jobs retry automatically with exponential backoff
- ✅ **Dead Letter Queue**: Permanently failed jobs move to DLQ
- ✅ **Persistent Storage**: Jobs persist across restarts using JSON file storage
- ✅ **Job Locking**: Prevents duplicate job execution across workers
- ✅ **Graceful Shutdown**: Workers finish current jobs before stopping
- ✅ **Configurable**: Set retry count and backoff base via CLI

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd FLAME_BACKEND
```

2. Install dependencies:
```bash
npm install
```

3. Make the CLI executable (Unix/Linux/Mac):
```bash
chmod +x src/cli.js
```

4. Link globally (optional):
```bash
npm link
```

## Setup Instructions

The project uses file-based storage (JSON) for persistence. The storage directory and config directory will be automatically created on first run:

- Job storage: `./data/jobs.json`
- Configuration: `./config/default.json`

## Usage Examples

### Enqueue a Job

```bash
# Enqueue a job using JSON string
queuectl enqueue '{"id":"job1","command":"echo hello world"}'

# Enqueue a job with all fields
queuectl enqueue '{"id":"job2","command":"sleep 2","max_retries":3}'
```

### Start Workers

```bash
# Start a single worker
queuectl worker start

# Start multiple workers
queuectl worker start --count 3
```

### Stop Workers

```bash
# Stop all workers gracefully
queuectl worker stop
```

### Check Status

```bash
# Show summary of jobs and workers
queuectl status
```

**Example Output:**
```
=== Job Queue Status ===

Jobs:
  pending: 2
  processing: 1
  completed: 10
  failed: 1
  dead: 0
  total: 14

Workers:
  Active: 3

  Worker worker-1234567890-abc123:
    Current Job: job-123
    Processed: 5
    Failed: 1

  Worker worker-1234567891-def456:
    Current Job: None
    Processed: 3
    Failed: 0

  Worker worker-1234567892-ghi789:
    Current Job: None
    Processed: 2
    Failed: 0
```

### List Jobs

```bash
# List all jobs
queuectl list

# List jobs by state
queuectl list --state pending
queuectl list --state completed
queuectl list --state failed
queuectl list --state dead
```

### Dead Letter Queue Operations

```bash
# List all DLQ jobs
queuectl dlq list

# Retry a DLQ job
queuectl dlq retry job1
```

### Configuration Management

```bash
# Show current configuration
queuectl config get

# Set max retries
queuectl config set max-retries 5

# Set backoff base
queuectl config set backoff-base 3
```

## Architecture Overview

### Job Lifecycle

1. **Pending**: Job is waiting to be picked up by a worker
2. **Processing**: Job is currently being executed by a worker
3. **Completed**: Job executed successfully
4. **Failed**: Job failed but is retryable
5. **Dead**: Job permanently failed and moved to DLQ

### Project Structure (MVC Pattern)

```
FLAME_BACKEND/
├── src/
│   ├── models/          # Data models
│   │   ├── Job.js       # Job model with state management
│   │   └── Config.js    # Configuration model
│   ├── services/        # Business logic
│   │   ├── StorageService.js    # File-based persistence
│   │   ├── ExecutionService.js  # Command execution
│   │   ├── JobService.js        # Job management logic
│   │   └── WorkerService.js     # Worker process management
│   ├── controllers/     # Request handlers
│   │   ├── JobController.js
│   │   ├── WorkerController.js
│   │   ├── StatusController.js
│   │   ├── DLQController.js
│   │   └── ConfigController.js
│   ├── views/           # Presentation layer
│   │   └── CLIView.js   # CLI output formatting
│   └── cli.js           # Main CLI entry point
├── data/                # Job storage (created at runtime)
├── config/              # Configuration files (created at runtime)
├── package.json
└── README.md
```

### Data Persistence

- **Storage**: JSON file-based storage (`./data/jobs.json`)
- **Locking**: File-based locking mechanism prevents race conditions
- **Persistence**: All job state changes are immediately persisted
- **Configuration**: Stored in `./config/default.json`

### Worker Management

- **Parallel Processing**: Multiple workers can process jobs simultaneously
- **Job Locking**: Jobs are immediately marked as "processing" when picked up to prevent duplicate execution
- **Graceful Shutdown**: Workers complete current jobs before stopping
- **Automatic Retry**: Failed jobs are automatically retried with exponential backoff

### Retry Mechanism

- **Exponential Backoff**: Delay = `base ^ attempts` seconds
- **Default Base**: 2 (configurable)
- **Example**: 
  - Attempt 1: 2^1 = 2 seconds
  - Attempt 2: 2^2 = 4 seconds
  - Attempt 3: 2^3 = 8 seconds

## Testing Instructions

### Manual Testing Scenarios

1. **Basic Job Completes Successfully**
```bash
# Terminal 1: Start worker
queuectl worker start --count 1

# Terminal 2: Enqueue a job
queuectl enqueue '{"id":"test1","command":"echo hello"}'

# Check status
queuectl status
```

2. **Failed Job Retries with Backoff and Moves to DLQ**
```bash
# Enqueue a job that will fail
queuectl enqueue '{"id":"fail1","command":"false","max_retries":2}'

# Monitor the job - it will retry with exponential backoff
queuectl list --state failed
queuectl list --state dead
```

3. **Multiple Workers Process Jobs Without Overlap**
```bash
# Start multiple workers
queuectl worker start --count 3

# Enqueue multiple jobs
queuectl enqueue '{"id":"job1","command":"sleep 1"}'
queuectl enqueue '{"id":"job2","command":"sleep 1"}'
queuectl enqueue '{"id":"job3","command":"sleep 1"}'

# Check status - each job should be processed by different workers
queuectl status
```

4. **Invalid Commands Fail Gracefully**
```bash
# Enqueue a job with invalid command
queuectl enqueue '{"id":"invalid1","command":"nonexistent-command"}'

# Job should fail and eventually move to DLQ
queuectl list --state failed
queuectl dlq list
```

5. **Job Data Survives Restart**
```bash
# Enqueue some jobs
queuectl enqueue '{"id":"persist1","command":"echo test"}'

# Stop workers and restart
queuectl worker stop
queuectl worker start

# Jobs should still be available
queuectl list
```

### Automated Test Script

Create a test file `test/test.js`:

```javascript
const { spawn } = require('child_process');
const path = require('path');

async function runCommand(cmd, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: 'inherit' });
    proc.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`Command failed with code ${code}`));
    });
  });
}

async function test() {
  console.log('Running queuectl tests...');
  
  // Clean up
  const fs = require('fs');
  if (fs.existsSync('./data')) {
    fs.rmSync('./data', { recursive: true, force: true });
  }
  
  // Test enqueue
  console.log('\n1. Testing enqueue...');
  await runCommand('node', ['src/cli.js', 'enqueue', '{"id":"test1","command":"echo hello"}']);
  
  // Test status
  console.log('\n2. Testing status...');
  await runCommand('node', ['src/cli.js', 'status']);
  
  // Test list
  console.log('\n3. Testing list...');
  await runCommand('node', ['src/cli.js', 'list']);
  
  console.log('\nTests completed!');
}

test().catch(console.error);
```

Run tests:
```bash
npm test
```

## Assumptions & Trade-offs

### Assumptions

1. **Single Machine**: The system is designed for single-machine deployment
2. **File Storage**: JSON file storage is sufficient for this use case
3. **Command Execution**: Jobs execute shell commands directly
4. **Unix-like Systems**: Command execution assumes Unix-like shell (works on Windows with Git Bash/WSL)

### Trade-offs

1. **Storage**: 
   - **Choice**: JSON file storage instead of SQLite/PostgreSQL
   - **Reason**: Simpler setup, no external dependencies, sufficient for single-machine deployment
   - **Limitation**: Not suitable for high-volume, distributed systems

2. **Locking**: 
   - **Choice**: File-based locking using `.lock` file
   - **Reason**: Simple and effective for single-machine scenarios
   - **Limitation**: Not suitable for distributed systems

3. **Worker Coordination**: 
   - **Choice**: In-memory worker coordination
   - **Reason**: Simpler implementation for single-machine deployment
   - **Limitation**: Workers must run in same process

4. **Job Execution**: 
   - **Choice**: Direct shell command execution
   - **Reason**: Flexible, supports any command-line tool
   - **Limitation**: Security concerns with untrusted commands

### Future Improvements

- [ ] SQLite database backend for better performance
- [ ] Distributed worker support across multiple machines
- [ ] Job priority queues
- [ ] Scheduled/delayed jobs with `run_at` field
- [ ] Job timeout handling
- [ ] Job output logging
- [ ] Metrics and execution statistics
- [ ] Web dashboard for monitoring
- [ ] Docker containerization

## Common Issues

### Jobs Not Processing

- Ensure workers are running: `queuectl worker start`
- Check job state: `queuectl list`
- Verify job commands are valid

### Permission Errors

- Ensure write permissions for `./data/` and `./config/` directories
- On Unix systems, ensure `src/cli.js` is executable

### Lock File Issues

- If `.lock` file persists, manually delete `./data/.lock`
- This can happen if the process crashes

## License

MIT

## Contributing

This is a sample implementation. Feel free to fork and extend!

