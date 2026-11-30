import type { Cmd, FromWorker, ToWorker, UiSnapshot } from "../shared/protocol";
import { FromWorkerSchema } from "../shared/schemas";
import { useGameStore } from "../store";
import { getTelemetryCollector } from "../telemetry";
import { debug, error, warn } from "../utils/logger";
import type { FrameHandler, FrameMessage, SimBridge, SimBridgeOptions, WorkerLike } from "./types";
import { defaultWorkerFactory } from "./workerFactory";

export const createSimBridge = (options: SimBridgeOptions = {}): SimBridge => {
  const workerFactory = options.workerFactory ?? defaultWorkerFactory;
  const budgetMs = options.budgetMs ?? 8;
  const maxSubsteps = options.maxSubsteps ?? 4;
  const onError = options.onError ?? ((message) => error(message));
  const maxRetries = options.maxRetries ?? 3;
  const retryDelayMs = options.retryDelayMs ?? 1000;
  const enableHandlerTiming = options.enableHandlerTiming ?? false;

  let worker: WorkerLike | null = null;
  let running = false;
  let resetClock = false;
  let rafId: number | null = null;
  let initSent = false;
  let stepInFlight = false;
  let disabled = false;
  let frameId = 0;
  let cmdQueue: Cmd[] = [];
  const frameHandlers = new Set<FrameHandler>();
  const handlerTimings = new Map<FrameHandler, { total: number; count: number }>();
  let lastFrame: FrameMessage | null = null;
  let errorCount = 0;
  let retryTimeout: ReturnType<typeof setTimeout> | null = null;

  const telemetry = getTelemetryCollector();

  const handleMessage = (event: MessageEvent<FromWorker>) => {
    // Optimization: avoid Zod parsing for high-frequency FRAME messages
    // We trust usage of internal worker and defined protocol.
    const raw = event.data as FromWorker;

    if (raw && typeof raw === "object" && "t" in raw) {
      if (raw.t === "FRAME") {
        stepInFlight = false;
        lastFrame = raw;

        // Optional performance instrumentation for frame handlers
        if (enableHandlerTiming) {
          frameHandlers.forEach((handler) => {
            const start = performance.now();
            handler(raw);
            const duration = performance.now() - start;

            const timing = handlerTimings.get(handler) ?? { total: 0, count: 0 };
            timing.total += duration;
            timing.count += 1;
            handlerTimings.set(handler, timing);

            // Log timing every 300 frames (approximately every 5 seconds at 60fps)
            if (timing.count % 300 === 0) {
              const avg = timing.total / timing.count;
              debug(
                `[SimBridge] Frame handler avg: ${avg.toFixed(3)}ms (${timing.count} calls, ${timing.total.toFixed(1)}ms total)`,
              );
            }
          });
        } else {
          // Fast path: no timing overhead
          frameHandlers.forEach((handler) => handler(raw));
        }
        return;
      }
    }

    // For other messages (INIT, READY, ERROR, etc) use safe parse for robustness
    const parse = FromWorkerSchema.safeParse(event.data);
    if (!parse.success) {
      error("SimBridge received invalid message from worker:", parse.error);
      return;
    }
    const msg = parse.data;

    if (msg.t === "ERROR") {
      stepInFlight = false;
      errorCount++;
      telemetry.recordWorkerError();

      const errorMessage = `Sim worker error (attempt ${errorCount}/${maxRetries}): ${msg.message}`;
      warn(errorMessage);
      onError(errorMessage);

      if (errorCount < maxRetries) {
        // Retry by restarting the worker
        telemetry.recordWorkerRetry();
        warn(`Retrying sim worker in ${retryDelayMs}ms...`);

        if (retryTimeout) {
          clearTimeout(retryTimeout);
        }

        retryTimeout = setTimeout(() => {
          retryTimeout = null;
          attemptWorkerRestart();
        }, retryDelayMs);
      } else {
        // Max retries exceeded, disable worker
        disabled = true;
        error(`Sim worker failed after ${maxRetries} attempts. Worker disabled.`);
      }
    }
  };

  const attemptWorkerRestart = () => {
    if (disabled) return;

    // Terminate existing worker
    if (worker) {
      worker.removeEventListener("message", handleMessage);
      worker.terminate?.();
      worker = null;
      initSent = false;
    }

    // Create new worker
    try {
      ensureWorker();
      warn("Sim worker restarted successfully");
    } catch (err) {
      error("Failed to restart sim worker:", err);
      disabled = true;
    }
  };

  const ensureWorker = () => {
    if (worker) return;
    worker = workerFactory();
    worker.addEventListener("message", handleMessage);
    if (!initSent) {
      const state = useGameStore.getState();
      // Project the persistent store into a plain data-only object so the
      // worker can rehydrate its UiSnapshot. Only the fields the engine reads
      // are forwarded; no functions are included.
      const saveState: Partial<UiSnapshot> = {
        credits: state.credits,
        prestigeLevel: state.prestigeLevel,
        landingProfile: state.landingProfile,
        droneCount: state.droneCount,
        haulerCount: state.haulerCount,
        underwaterDroneCount: state.underwaterDroneCount,
        miningSpeedLevel: state.miningSpeedLevel,
        moveSpeedLevel: state.moveSpeedLevel,
        laserPowerLevel: state.laserPowerLevel,
        minedBlocks: state.minedBlocks,
        totalBlocks: state.totalBlocks,
        outposts: state.outposts,
      };

      worker.postMessage({ t: "INIT", saveState });
      initSent = true;
    }
  };

  const step = (nowMs: number) => {
    if (disabled) return;
    ensureWorker();
    if (!worker || stepInFlight) return;

    const cmds = cmdQueue;
    cmdQueue = [];
    const message: ToWorker = {
      t: "STEP",
      frameId,
      nowMs,
      ...(resetClock ? { resetClock } : {}),
      budgetMs,
      maxSubsteps,
      cmds,
    };
    resetClock = false;
    frameId += 1;
    stepInFlight = true;
    worker.postMessage(message);
  };

  const loop = (nowMs: number) => {
    if (!running) return;
    step(nowMs);
    rafId = requestAnimationFrame(loop);
  };

  const start = () => {
    if (running) return;
    running = true;
    ensureWorker();
    rafId = requestAnimationFrame(loop);
  };

  const pause = () => {
    running = false;
    resetClock = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const stop = () => {
    pause();
    resetClock = false;
    if (retryTimeout) {
      clearTimeout(retryTimeout);
      retryTimeout = null;
    }
    if (worker) {
      worker.removeEventListener("message", handleMessage);
      worker.terminate?.();
      worker = null;
    }
    stepInFlight = false;
    disabled = false;
    initSent = false;
    lastFrame = null;
    errorCount = 0;
  };

  const enqueue = (cmd: Cmd) => {
    cmdQueue.push(cmd);
  };

  const onFrame = (handler: FrameHandler) => {
    frameHandlers.add(handler);
    if (lastFrame) {
      handler(lastFrame);
    }
    return () => {
      frameHandlers.delete(handler);
    };
  };

  return {
    start,
    pause,
    stop,
    step,
    enqueue,
    onFrame,
    getLastFrame: () => lastFrame,
    isRunning: () => running,
  };
};
