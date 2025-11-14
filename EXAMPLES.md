# queuectl - Usage Examples

## Quick Start

1. Install dependencies:
```bash
npm install
```

2. Start a worker:
```bash
node src/cli.js worker start --count 2
```

3. In another terminal, enqueue a job:
```bash
node src/cli.js enqueue '{"id":"job1","command":"echo hello world"}'
```

## Example Scenarios

### Scenario 1: Successful Job Execution

```bash
# Terminal 1: Start worker
node src/cli.js worker start --count 1

# Terminal 2: Enqueue a job
node src/cli.js enqueue '{"id":"success1","command":"echo Success"}'

# Check status
node src/cli.js status

# List completed jobs
node src/cli.js list --state completed
```

### Scenario 2: Failed Job with Retry

```bash
# Enqueue a job that will fail (using 'false' command which returns non-zero exit code)
node src/cli.js enqueue '{"id":"fail1","command":"false","max_retries":3}'

# Monitor the job
node src/cli.js list --state failed

# After retries are exhausted, check DLQ
node src/cli.js dlq list
```

### Scenario 3: Multiple Workers Processing Jobs

```bash
# Start multiple workers
node src/cli.js worker start --count 3

# Enqueue multiple jobs
node src/cli.js enqueue '{"id":"job1","command":"sleep 1"}'
node src/cli.js enqueue '{"id":"job2","command":"sleep 1"}'
node src/cli.js enqueue '{"id":"job3","command":"sleep 1"}'
node src/cli.js enqueue '{"id":"job4","command":"sleep 1"}'
node src/cli.js enqueue '{"id":"job5","command":"sleep 1"}'

# Check status - should show jobs being processed by different workers
node src/cli.js status
```

### Scenario 4: Configuration Management

```bash
# View current configuration
node src/cli.js config get

# Set max retries
node src/cli.js config set max-retries 5

# Set backoff base (exponential backoff multiplier)
node src/cli.js config set backoff-base 3

# Verify configuration
node src/cli.js config get
```

### Scenario 5: Dead Letter Queue Operations

```bash
# List all DLQ jobs
node src/cli.js dlq list

# Retry a specific DLQ job
node src/cli.js dlq retry job1
```

### Scenario 6: Job Persistence Across Restarts

```bash
# Enqueue some jobs
node src/cli.js enqueue '{"id":"persist1","command":"echo test1"}'
node src/cli.js enqueue '{"id":"persist2","command":"echo test2"}'

# Stop workers
node src/cli.js worker stop

# Restart workers (jobs should still be there)
node src/cli.js worker start --count 2

# Check status - jobs should still be available
node src/cli.js status
```

## Windows Examples

On Windows, you may need to use different commands:

```bash
# Windows CMD
node src\cli.js enqueue "{\"id\":\"job1\",\"command\":\"echo hello\"}"

# PowerShell
node src/cli.js enqueue '{\"id\":\"job1\",\"command\":\"echo hello\"}'

# Or use a JSON file
# job.json:
{
  "id": "job1",
  "command": "echo hello"
}

node src/cli.js enqueue job.json
```

## Testing Commands

Run the test suite:
```bash
npm test
```

Or run individual test scenarios manually using the examples above.

