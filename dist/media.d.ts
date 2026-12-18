import type { ContentBlock } from '@agentclientprotocol/sdk';
import type { Transcriber } from './transcriber.js';
/**
 * Default scratch dir for downloaded media. `/tmp` is the posix default;
 * on Windows it would resolve to a stray `\tmp` on the current drive
 * root, so the OS temp dir is used instead. Posix behavior is unchanged.
 */
export declare function defaultUploadsDir(): string;
export interface FetchBufferOpts {
    retries?: number;
    retryDelayMs?: number;
}
/**
 * Download a URL into a Buffer with retries.
 *
 * `fetch` failures on messaging-platform CDNs are usually transient
 * (DNS/connection resets), so retry a few times with linear backoff.
 * HTTP 4xx fails fast; 5xx and network errors are retried.
 */
export declare function fetchBuffer(url: string, opts?: FetchBufferOpts): Promise<Buffer>;
export interface MediaHandlerOpts {
    uploadsDir: string;
    supportsImage: boolean;
    /** Optional voice-note transcriber; when set, voice notes become text. */
    transcriber?: Transcriber | null;
    /** Delete the audio file after transcription (success AND failure). */
    deleteAfterTranscribe?: boolean;
}
export interface DownloadedFile {
    path: string;
    mimeType: string;
    filename: string;
    data: string;
}
/**
 * Media handler: downloads files from messaging platforms,
 * saves them to disk, and converts to ACP ContentBlocks.
 */
export declare class MediaHandler {
    private uploadsDir;
    private supportsImage;
    private transcriber;
    private deleteAfterTranscribe;
    constructor({ uploadsDir, supportsImage, transcriber, deleteAfterTranscribe, }: MediaHandlerOpts);
    /**
     * Save raw buffer data to disk and return file info with base64 data.
     */
    saveFile(data: Buffer, mimeType: string, ext: string): DownloadedFile;
    /**
     * Convert a downloaded file to ACP ContentBlocks.
     *
     * - Images + agent supports image → ImageContent (base64)
     * - Anything else → ResourceLink (file:// URI)
     */
    toContentBlocks(file: DownloadedFile, caption?: string): ContentBlock[];
    /**
     * Download + save + convert in one step.
     * Returns ContentBlocks ready for session.prompt().
     */
    processMedia(downloadFn: () => Promise<Buffer>, mimeType: string, ext: string, caption?: string): Promise<ContentBlock[]>;
    /** Whether voice notes should go through transcription. */
    get canTranscribe(): boolean;
    /**
     * Download a voice note, transcribe it, and return a plain text block —
     * indistinguishable from a typed message for the agent. The audio file is
     * deleted afterwards (always on failure; on success per
     * `deleteAfterTranscribe`). Throws on any failure so callers can notify
     * the user; nothing is enqueued in that case.
     */
    processVoiceNote(downloadFn: () => Promise<Buffer>, mimeType: string, ext: string, caption?: string): Promise<ContentBlock[]>;
}
//# sourceMappingURL=media.d.ts.map