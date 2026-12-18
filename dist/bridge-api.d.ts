import { type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AliasDirectory } from './aliases.js';
import type { JobManager } from './jobs.js';
/** Default cap for agent-sent files — Telegram bot uploads max ~50MB. */
export declare const DEFAULT_MAX_FILE_BYTES: number;
/** How the API delivers agent-requested file sends to a platform chat. */
export interface FileSendHandlers {
    /**
     * Resolve `to` (agent alias like `Telegram/Familia`, or the bracketed
     * prompt form) to a platform chat. Undefined `to` = current chat.
     */
    resolve(to: string | undefined): {
        platform: string;
        chatId: string | number;
        alias: string;
    } | {
        error: string;
    };
    /** Deliver the file through the platform transport. */
    send(platform: string, chatId: string | number, filePath: string, caption?: string): Promise<void>;
}
export interface BridgeApiOptions {
    jobs: JobManager;
    /**
     * IANA timezone (`config.timezone`) for absolute times without an
     * explicit zone. Required for naive absolute times — unset means they
     * are rejected rather than guessed against the host's system zone.
     */
    timezone?: string;
    /** Chat alias directory powering list_aliases + send_file `to`. */
    aliases?: AliasDirectory | null;
    /** File delivery plumbing (alias → platform chat → transport). */
    fileSend?: FileSendHandlers;
    /**
     * Directories the agent may send files from (realpath containment).
     * Defaults to the process cwd when unset — bridge.ts always passes
     * the configured set (agent cwd + uploads dir + tmpdir).
     */
    allowedPaths?: string[];
    /** Max file size in bytes (default DEFAULT_MAX_FILE_BYTES). */
    maxFileSizeBytes?: number;
}
/**
 * Shared handler — exported for tests so tools can be exercised without
 * spawning the MCP server.
 */
export declare function createBridgeApiHandler({ jobs, timezone, aliases, fileSend, allowedPaths, maxFileSizeBytes, }: BridgeApiOptions): (req: IncomingMessage, res: ServerResponse) => Promise<void>;
/**
 * Start the loopback API. Returns the server and the port it bound to
 * (port 0 = ephemeral; read the real port from the returned value).
 */
export declare function startBridgeApi(opts: BridgeApiOptions & {
    host?: string;
    port?: number;
}): Promise<{
    server: Server;
    port: number;
}>;
//# sourceMappingURL=bridge-api.d.ts.map