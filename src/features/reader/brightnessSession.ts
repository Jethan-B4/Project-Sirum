/** Native brightness writes must finish in order, even across different reader screens. */
export function createBrightnessSession(device: {
  captureRestore(): Promise<() => Promise<void>>;
  set(value: number): Promise<void>;
}) {
  let revision = 0;
  let queue = Promise.resolve();
  let restore: (() => Promise<void>) | undefined;
  let applied: number | undefined;

  return (value: number | null) => {
    const requested = ++revision;
    queue = queue.catch(() => {}).then(async () => {
      if (value === null) {
        if (restore) await restore();
        restore = undefined;
        applied = undefined;
        return;
      }
      if (requested !== revision || value === applied) return;
      if (!restore) {
        const baseline = await device.captureRestore();
        if (requested !== revision) return;
        restore = baseline;
      }
      await device.set(value);
      applied = value;
    });
    return queue;
  };
}
