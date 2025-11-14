const { spawn } = require('child_process');
const fs = require('fs').promises;
const path = require('path');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runCommand(cmd, args, silent = false) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { 
      stdio: silent ? 'pipe' : 'inherit',
      shell: true
    });
    
    let stdout = '';
    let stderr = '';
    
    if (silent) {
      proc.stdout.on('data', (data) => {
        stdout += data.toString();
      });
      proc.stderr.on('data', (data) => {
        stderr += data.toString();
      });
    }
    
    proc.on('exit', (code) => {
      resolve({ code, stdout, stderr });
    });
    
    proc.on('error', (error) => {
      reject(error);
    });
  });
}

async function cleanup() {
  console.log('Cleaning up...');
  try {
    const fsSync = require('fs');
    if (fsSync.existsSync('./data')) {
      fsSync.rmSync('./data', { recursive: true, force: true });
    }
    if (fsSync.existsSync('./config')) {
      fsSync.rmSync('./config', { recursive: true, force: true });
    }
  } catch (error) {
    // Ignore cleanup errors
  }
}

async function test() {
  console.log('=====================================');
  console.log('Running queuectl Test Suite');
  console.log('=====================================\n');
  
  await cleanup();
  
  const cli = 'node';
  const cliPath = path.join(__dirname, '..', 'src', 'cli.js');
  
  let passed = 0;
  let failed = 0;
  
  // Test 1: Enqueue a job
  console.log('Test 1: Enqueue a job');
  try {
    const result = await runCommand(cli, [cliPath, 'enqueue', '{"id":"test1","command":"echo hello"}']);
    if (result.code === 0) {
      console.log('✓ PASSED\n');
      passed++;
    } else {
      console.log('✗ FAILED\n');
      failed++;
    }
  } catch (error) {
    console.log('✗ FAILED:', error.message, '\n');
    failed++;
  }
  
  await sleep(500);
  
  // Test 2: List jobs
  console.log('Test 2: List all jobs');
  try {
    const result = await runCommand(cli, [cliPath, 'list']);
    if (result.code === 0) {
      console.log('✓ PASSED\n');
      passed++;
    } else {
      console.log('✗ FAILED\n');
      failed++;
    }
  } catch (error) {
    console.log('✗ FAILED:', error.message, '\n');
    failed++;
  }
  
  await sleep(500);
  
  // Test 3: Check status
  console.log('Test 3: Check status');
  try {
    const result = await runCommand(cli, [cliPath, 'status']);
    if (result.code === 0) {
      console.log('✓ PASSED\n');
      passed++;
    } else {
      console.log('✗ FAILED\n');
      failed++;
    }
  } catch (error) {
    console.log('✗ FAILED:', error.message, '\n');
    failed++;
  }
  
  await sleep(500);
  
  // Test 4: List pending jobs
  console.log('Test 4: List pending jobs');
  try {
    const result = await runCommand(cli, [cliPath, 'list', '--state', 'pending']);
    if (result.code === 0) {
      console.log('✓ PASSED\n');
      passed++;
    } else {
      console.log('✗ FAILED\n');
      failed++;
    }
  } catch (error) {
    console.log('✗ FAILED:', error.message, '\n');
    failed++;
  }
  
  await sleep(500);
  
  // Test 5: Config get
  console.log('Test 5: Get configuration');
  try {
    const result = await runCommand(cli, [cliPath, 'config', 'get']);
    if (result.code === 0) {
      console.log('✓ PASSED\n');
      passed++;
    } else {
      console.log('✗ FAILED\n');
      failed++;
    }
  } catch (error) {
    console.log('✗ FAILED:', error.message, '\n');
    failed++;
  }
  
  await sleep(500);
  
  // Test 6: Config set
  console.log('Test 6: Set configuration');
  try {
    const result = await runCommand(cli, [cliPath, 'config', 'set', 'max-retries', '5']);
    if (result.code === 0) {
      console.log('✓ PASSED\n');
      passed++;
    } else {
      console.log('✗ FAILED\n');
      failed++;
    }
  } catch (error) {
    console.log('✗ FAILED:', error.message, '\n');
    failed++;
  }
  
  await sleep(500);
  
  // Test 7: DLQ list
  console.log('Test 7: List DLQ jobs');
  try {
    const result = await runCommand(cli, [cliPath, 'dlq', 'list']);
    if (result.code === 0) {
      console.log('✓ PASSED\n');
      passed++;
    } else {
      console.log('✗ FAILED\n');
      failed++;
    }
  } catch (error) {
    console.log('✗ FAILED:', error.message, '\n');
    failed++;
  }
  
  // Summary
  console.log('=====================================');
  console.log('Test Summary');
  console.log('=====================================');
  console.log(`Total Tests: ${passed + failed}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log('=====================================\n');
  
  if (failed > 0) {
    process.exit(1);
  }
}

test().catch((error) => {
  console.error('Test suite error:', error);
  process.exit(1);
});

