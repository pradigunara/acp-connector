import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { log } from './logger.js';
export function transcriptionEnabled(config) {
    return config?.enabled !== false;
}
export function deleteAfterTranscribe(config) {
    return config?.deleteAfterTranscribe !== false;
}
/** Default worker idle timeout: covers a conversation's voice-note bursts. */
export const DEFAULT_IDLE_TIMEOUT_MS = 10 * 60 * 1000;
function workerScript() {
    const isTs = import.meta.url.endsWith('.ts');
    const script = fileURLToPath(new URL(`./transcription-worker.${isTs ? 'ts' : 'js'}`, import.meta.url));
    return isTs
        ? { command: 'npx', args: ['tsx', script] }
        : { command: process.execPath, args: [script] };
}
/**
 * Transcriber backed by the worker process. Requests are newline-delimited
 * JSON on the child's stdin, responses come back on stdout keyed by id.
 * The worker serializes decodes internally, so concurrent requests are
 * safe — they just queue inside the child.
 */
export class WorkerTranscriber {
    opts;
    child = null;
    stdoutBuf = '';
    nextId = 1;
    pending = new Map();
    constructor(opts) {
        this.opts = opts;
    }
    async transcribe(path) {
        this.ensureWorker();
        const id = this.nextId++;
        return await new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            const line = `${JSON.stringify({ id, path, opts: this.requestOpts() })}\n`;
            this.child?.stdin?.write(line, (err) => {
                if (err) {
                    this.pending.delete(id);
                    reject(new Error(`transcription worker write failed: ${err.message}`));
                }
            });
        });
    }
    /** Test seam: whether a worker process is currently running. */
    get workerRunning() {
        return this.child !== null;
    }
    /** Test seam: pid of the current worker, if any. */
    get workerPid() {
        return this.child?.pid;
    }
    /** Shut the worker down now (test seam + bridge shutdown). */
    stop() {
        const child = this.child;
        if (!child)
            return;
        this.child = null;
        try {
            child.stdin?.end();
        }
        catch {
            // already closed
        }
        this.failAll(new Error('transcription worker stopped'));
    }
    requestOpts() {
        return {
            cacheDir: this.opts.cacheDir,
            numThreads: this.opts.numThreads,
            lockTimeoutMs: this.opts.lockTimeoutMs,
        };
    }
    ensureWorker() {
        if (this.child)
            return;
        const { command, args } = this.opts.spawnSpec ?? workerScript();
        const child = spawn(command, [...args, String(this.opts.idleTimeoutMs)], {
            stdio: ['pipe', 'pipe', 'pipe'],
        });
        this.child = child;
        child.stdout?.setEncoding('utf8');
        child.stdout?.on('data', (chunk) => this.onStdout(chunk));
        child.stderr?.setEncoding('utf8');
        child.stderr?.on('data', (chunk) => {
            for (const line of chunk.split('\n')) {
                const trimmed = line.trim();
                if (trimmed)
                    log.info(`🎙️ [transcription] ${trimmed.replace(/^worker: /, '')}`);
            }
        });
        child.on('error', (err) => {
            log.warn(`🎙️ transcription worker spawn error: ${err.message}`);
            this.dropWorker(new Error(`transcription worker error: ${err.message}`));
        });
        child.on('exit', (code, signal) => {
            // Idle self-exit is routine (code 0); anything else is worth surfacing
            // because in-flight transcriptions just died with it.
            if (code !== 0 || signal) {
                log.warn(`🎙️ transcription worker exited unexpectedly (code ${code}, signal ${signal})`);
            }
            this.dropWorker(new Error('transcription worker exited before responding'));
        });
        log.info('🎙️ transcription worker started');
    }
    dropWorker(err) {
        if (!this.child)
            return;
        this.child = null;
        this.failAll(err);
    }
    failAll(err) {
        const pending = [...this.pending.values()];
        this.pending.clear();
        for (const p of pending)
            p.reject(err);
    }
    onStdout(chunk) {
        this.stdoutBuf += chunk;
        let idx = this.stdoutBuf.indexOf('\n');
        while (idx >= 0) {
            const line = this.stdoutBuf.slice(0, idx);
            this.stdoutBuf = this.stdoutBuf.slice(idx + 1);
            this.handleLine(line);
            idx = this.stdoutBuf.indexOf('\n');
        }
    }
    handleLine(line) {
        let msg;
        try {
            msg = JSON.parse(line);
        }
        catch {
            log.warn(`🎙️ transcription worker emitted a non-JSON line`);
            return;
        }
        if (typeof msg.id !== 'number')
            return;
        const req = this.pending.get(msg.id);
        if (!req)
            return;
        this.pending.delete(msg.id);
        if (typeof msg.text === 'string')
            req.resolve(msg.text);
        else
            req.reject(new Error(msg.error ?? 'transcription failed'));
    }
}
/**
 * Build a Transcriber backed by a worker process.
 * Returns null when transcription is disabled — callers keep the legacy
 * resource_link path.
 */
export function createTranscriber(config) {
    if (!transcriptionEnabled(config))
        return null;
    return new WorkerTranscriber({
        cacheDir: config?.cacheDir,
        numThreads: config?.numThreads,
        lockTimeoutMs: config?.lockTimeoutMs,
        idleTimeoutMs: config?.idleTimeoutMs ?? DEFAULT_IDLE_TIMEOUT_MS,
    });
}
//# sourceMappingURL=transcriber.js.map