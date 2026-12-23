import { createLogger } from '../../../shared/logger';
import { claimAndProcessPendingCatalogTask } from './catalog-service';

const logger = createLogger('catalog-queue-runner');
const IN_PROCESS_MAX_WORKERS = 2;

interface QueueRunnerState {
  activeWorkers: number;
  recheckRequested: boolean;
}

declare global {
  var __wafarInProcessQueueState: QueueRunnerState | undefined;
}

function getQueueState(): QueueRunnerState {
  if (!globalThis.__wafarInProcessQueueState) {
    globalThis.__wafarInProcessQueueState = {
      activeWorkers: 0,
      recheckRequested: false,
    };
  }
  return globalThis.__wafarInProcessQueueState;
}

async function runDrainWorker(workerIndex: number): Promise<void> {
  const state = getQueueState();
  try {
    while (true) {
      state.recheckRequested = false;
      const processed = await claimAndProcessPendingCatalogTask();
      if (!processed && !state.recheckRequested) break;
    }
  } catch (err: unknown) {
    logger.error('In-process catalog queue worker failed', {
      workerIndex,
      reason: err instanceof Error ? err.message : String(err),
    });
  } finally {
    state.activeWorkers = Math.max(0, state.activeWorkers - 1);
    if (state.recheckRequested && state.activeWorkers < IN_PROCESS_MAX_WORKERS) {
      kickCatalogQueue();
    }
  }
}

export function kickCatalogQueue(): void {
  const state = getQueueState();
  state.recheckRequested = true;
  if (state.activeWorkers >= IN_PROCESS_MAX_WORKERS) return;
  const workerIndex = state.activeWorkers + 1;
  state.activeWorkers = workerIndex;
  queueMicrotask(() => {
    void runDrainWorker(workerIndex);
  });
}

export function getInProcessQueueActiveWorkers(): number {
  return getQueueState().activeWorkers;
}
