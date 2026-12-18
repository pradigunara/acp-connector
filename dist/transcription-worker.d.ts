/**
 * Transcription worker — a short-lived child process that owns the
 * speech-recognition singleton (parakeet model + onnx runtime, ~2GB
 * resident) so the bridge process never pays that cost.
 *
 * Protocol: newline-delimited JSON over stdio.
 *   in:  { id: number, path: string, opts?: { cacheDir?, numThreads?, lockTimeoutMs? } }
 *   out: { id: number, text: string } | { id: number, error: string }
 *
 * Lifecycle: the worker exits on its own after `idleMs` without requests
 * (argv[2], default 10min) or when stdin closes (parent death — the pipe
 * closing is the orphan detector, no heartbeats needed). When the process
 * exits the OS reclaims the whole model footprint, guaranteed.
 */
export {};
//# sourceMappingURL=transcription-worker.d.ts.map