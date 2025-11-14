class Job {
  constructor(data) {
    this.id = data.id || this.generateId();
    this.command = data.command;
    this.state = data.state || 'pending';
    this.attempts = data.attempts || 0;
    this.max_retries = data.max_retries || 3;
    this.created_at = data.created_at || new Date().toISOString();
    this.updated_at = data.updated_at || new Date().toISOString();
    this.run_at = data.run_at || null;
    this.error = data.error || null;
    this.worker_id = data.worker_id || null;
  }

  generateId() {
    return `job-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
  }

  toJSON() {
    return {
      id: this.id,
      command: this.command,
      state: this.state,
      attempts: this.attempts,
      max_retries: this.max_retries,
      created_at: this.created_at,
      updated_at: this.updated_at,
      run_at: this.run_at,
      error: this.error,
      worker_id: this.worker_id
    };
  }

  static fromJSON(data) {
    return new Job(data);
  }

  updateState(newState, error = null) {
    this.state = newState;
    this.updated_at = new Date().toISOString();
    if (error) {
      this.error = error;
    }
  }

  incrementAttempts() {
    this.attempts += 1;
    this.updated_at = new Date().toISOString();
  }

  canRetry() {
    return this.attempts < this.max_retries && this.state !== 'dead';
  }

  shouldMoveToDLQ() {
    return this.attempts >= this.max_retries && this.state === 'failed';
  }
}

module.exports = Job;

