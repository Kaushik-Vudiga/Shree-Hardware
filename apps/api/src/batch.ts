export class PartialSweep extends Error {
  constructor(
    public completed: number,
    public failed: number,
  ) {
    super('Expiry batch incomplete');
  }
}
export async function runBatch<T>(rows: readonly T[], work: (row: T) => Promise<boolean>) {
  let completed = 0,
    failed = 0;
  for (const row of rows) {
    try {
      if (await work(row)) completed++;
    } catch {
      failed++;
    }
  }
  if (failed) throw new PartialSweep(completed, failed);
  return completed;
}
export class ExpiryLoop {
  private timer?: ReturnType<typeof setInterval>;
  private inFlight?: Promise<void>;
  private stopping = false;
  private lastSuccess: string | null = null;
  private lastFailure: string | null = null;
  private durationMs: number | null = null;
  private completed = 0;
  private failed: number | null = null;
  constructor(
    private readonly name: 'reservations' | 'quotations',
    private readonly work: () => Promise<number>,
  ) {}
  start() {
    if (this.timer || this.stopping) return;
    this.timer = setInterval(() => void this.tick(), 30000);
    this.timer.unref();
  }
  tick() {
    if (this.stopping) return Promise.resolve();
    if (!this.inFlight)
      this.inFlight = this.run().finally(() => {
        this.inFlight = undefined;
      });
    return this.inFlight;
  }
  private async run() {
    const start = performance.now();
    try {
      this.completed = await this.work();
      this.failed = 0;
      this.lastSuccess = new Date().toISOString();
    } catch (err) {
      this.lastFailure = new Date().toISOString();
      this.failed = err instanceof PartialSweep ? err.failed : null;
      this.completed = err instanceof PartialSweep ? err.completed : 0;
      console.error(
        JSON.stringify({
          worker: this.name,
          kind: 'expiry_failure',
          failed: this.failed,
          completed: this.completed,
        }),
      );
    } finally {
      this.durationMs = Math.round(performance.now() - start);
    }
  }
  snapshot() {
    return {
      enabled: !!this.timer,
      busy: !!this.inFlight,
      lastSuccess: this.lastSuccess,
      lastFailure: this.lastFailure,
      durationMs: this.durationMs,
      completed: this.completed,
      failed: this.failed,
    };
  }
  async stop() {
    this.stopping = true;
    clearInterval(this.timer);
    this.timer = undefined;
    await this.inFlight;
  }
}
