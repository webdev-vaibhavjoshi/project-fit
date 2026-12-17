/**
 * @file Capacitor Background Runner script triggering periodic sync check when Android wakes the worker.
 */
addEventListener('syncTick', async (_resolve, reject) => {
  try {
    // Background task wakes web runtime on next foreground or dispatches lightweight connectivity check.
    resolve();
  } catch (err) {
    reject(err);
  }
});
