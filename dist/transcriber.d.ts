import type { TranscriptionConfig } from './config.js';
/**
 * Voice-note transcription seam. Transcription runs in a detached worker
 * PROCESS (`transcription-worker.ts`): the speech model + onnx runtime
 * cost ~2GB resident, so they must never load in the bridge process. The
 * worker self-exits after `idleTimeoutMs` without requests (default 10min,
 * covering conversation bursts) or when the bridge dies, and the OS
 * reclaims the whole footprint on exit — no reliance on native libs
 * releasing memory gracefully.
 */
export interface Transcriber {
    /** Transcribe an audio file at `path`; returns plain text. Throws on failure. */
    transcribe(path: string): Promise<string>;
}
export declare function transcriptionEnabled(config?: TranscriptionConfig): boolean;
export declare function deleteAfterTranscribe(config?: TranscriptionConfig): boolean;
/** Default worker idle timeout: covers a conversation's voice-note bursts. */
export declare const DEFAULT_IDLE_TIMEOUT_MS: number;
export interface SpawnSpec {
    command: string;
    args: string[];
}
/**
 * Transcriber backed by the worker process. Requests are newline-delimited
 * JSON on the child's stdin, responses come back on stdout keyed by id.
 * The worker serializes decodes internally, so concurrent requests are
 * safe — they just queue inside the child.
 */
export declare class WorkerTranscriber implements Transcriber {
    private opts;
    private child;
    private stdoutBuf;
    private nextId;
    private pending;
    constructor(opts: {
        cacheDir?: string;
        numThreads?: number;
        lockTimeoutMs?: number;
        idleTimeoutMs: number;
        /** Test seam: override what process is spawned as the worker. */
        spawnSpec?: SpawnSpec;
    });
    transcribe(path: string): Promise<string>;
    /** Test seam: whether a worker process is currently running. */
    get workerRunning(): boolean;
    /** Test seam: pid of the current worker, if any. */
    get workerPid(): number | undefined;
    /** Shut the worker down now (test seam + bridge shutdown). */
    stop(): void;
    private requestOpts;
    private ensureWorker;
    private dropWorker;
    private failAll;
    private onStdout;
    private handleLine;
}
/**
 * Build a Transcriber backed by a worker process.
 * Returns null when transcription is disabled — callers keep the legacy
 * resource_link path.
 */
export declare function createTranscriber(config?: TranscriptionConfig): Transcriber | null;
//# sourceMappingURL=transcriber.d.ts.map