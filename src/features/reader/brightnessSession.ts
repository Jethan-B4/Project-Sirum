type Baseline = { level: number; restore(): Promise<void> };

function nextStep(signal: AbortSignal) {
  return new Promise<void>(resolve => {
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    const timer = setTimeout(finish, 24);
    signal.addEventListener('abort', finish, { once: true });
    if (signal.aborted) finish();
  });
}

/** Serialize native writes. Losing focus interrupts the ramp even if JS timers are suspended. */
export function createBrightnessSession(device: {
  capture(): Promise<Baseline>;
  set(value: number): Promise<void>;
}, pause = nextStep) {
  let queue = Promise.resolve();
  let baseline: Baseline | undefined;
  let applied: number | undefined;
  let controller: AbortController | undefined;

  return (target: number | null) => {
    controller?.abort();
    const request = new AbortController();
    controller = request;
    queue = queue.catch(() => {}).then(async () => {
      if (target === null) {
        if (baseline) await baseline.restore();
        baseline = undefined;
        applied = undefined;
        return;
      }
      if (request.signal.aborted) return;
      baseline ??= await device.capture();
      const start = applied ?? baseline.level;
      const steps = Math.max(1, Math.min(16, Math.ceil(Math.abs(target - start) * 24)));
      for (let step = 1; step <= steps; step++) {
        if (request.signal.aborted || applied === target) return;
        const t = step / steps;
        const level = step === steps ? target : start + (target - start) * t * t * (3 - 2 * t);
        await device.set(level);
        applied = level;
        if (step < steps && !request.signal.aborted) await pause(request.signal);
      }
    });
    return queue;
  };
}
