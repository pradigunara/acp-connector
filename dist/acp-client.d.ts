import type { ChildProcess } from 'node:child_process';
import type { ActiveSession, ActiveSessionMessage, AgentCapabilities, AvailableCommand, ContentBlock, PromptCapabilities, PromptResponse, ProtocolVersion, RequestPermissionRequest, RequestPermissionResponse, SessionConfigOption, SessionInfo, SessionModeState } from '@agentclientprotocol/sdk';
/** Bridge version reported to agents and shown by /status. */
export declare const BRIDGE_VERSION: string;
/** Callback invoked when the agent requests permission for a tool call. */
type PermissionCallback = (params: RequestPermissionRequest) => Promise<RequestPermissionResponse> | RequestPermissionResponse;
/** Constructor options for {@link AcpClient}. */
interface AcpClientOptions {
    /** Full command to launch the agent (e.g. "acp-agent serve"). */
    agentCmd: string;
    /** Working directory for the subprocess. */
    agentCwd?: string;
    /** Path to MCP/session config jsonc. */
    sessionConfigPath?: string;
    /** Session ID to load/resume. */
    sessionId?: string;
    /** Initial session mode to set after session creation/load. */
    sessionMode?: string;
    /** Extra MCP servers to attach to every session (merged into session params). */
    mcpServers?: unknown[];
    /** Permission request callback. */
    onPermission?: PermissionCallback;
    /** Called when the agent process exits unexpectedly (not via kill()). */
    onExit?: (code: number | null, signal: string | null) => void;
    /** Called whenever the active session id changes (create/load/resume). */
    onSessionIdChange?: (sessionId: string) => void;
}
/**
 * ACP client using the official @agentclientprotocol/sdk.
 *
 * Spawns any ACP-compatible agent, initializes the protocol,
 * and exposes an active session for prompting and reading updates.
 */
export declare class AcpClient {
    agentCmd: string;
    agentCwd: string;
    sessionConfigPath: string | null;
    extraMcpServers: unknown[];
    resumeSessionId: string | null;
    initialSessionMode: string | null;
    onPermission: PermissionCallback | null;
    onExit: ((code: number | null, signal: string | null) => void) | null;
    onSessionIdChange: ((sessionId: string) => void) | null;
    proc: ChildProcess | null;
    restartCount: number;
    session: ActiveSession | null;
    protocolVersion: ProtocolVersion | null;
    /** Agent identity from the initialize handshake (name/title/version). */
    agentInfo: {
        name: string;
        title?: string | null;
        version: string;
    } | null;
    sessionId: string | null;
    modes: SessionModeState | null | undefined;
    configOptions: SessionConfigOption[] | null;
    availableCommands: AvailableCommand[] | null;
    promptCapabilities: PromptCapabilities | null;
    agentCapabilities: AgentCapabilities | null;
    private _ctx;
    private _keepAlive;
    private _disconnect;
    private _sessionReady;
    private _sessionResolve;
    private _sessionReject;
    private _started;
    private _killed;
    /** FIFO shared turn lock across bots sharing this single ACP session. */
    private _turnQueue;
    private _turnHeld;
    /**
     * @param opts - Constructor options.
     */
    constructor({ agentCmd, agentCwd, sessionConfigPath, sessionId, sessionMode, mcpServers, onPermission, onExit, onSessionIdChange, }: AcpClientOptions);
    _loadSessionConfig(): Record<string, unknown> | null;
    /**
     * Session params for session/new|load|resume: user session config plus
     * any extra MCP servers injected by the bridge (e.g. the A2A network).
     */
    _sessionParams(fallback: Record<string, unknown>): Record<string, unknown>;
    start(): Promise<void>;
    _handlePermission(params: RequestPermissionRequest): Promise<RequestPermissionResponse>;
    /**
     * Acquire the shared turn lock for this ACP session. Every bot sharing
     * one AcpClient has its own queue, but the protocol exposes one update
     * stream per session — Turns must be serialized bridge-wide so a bot's
     * drain loop can't steal another bot's updates. Resolves with an
     * idempotent release function; waiters are granted in FIFO order.
     */
    acquireTurn(): Promise<() => void>;
    prompt(text: string | ContentBlock | ContentBlock[]): Promise<PromptResponse>;
    nextUpdate(): Promise<ActiveSessionMessage>;
    cancel(): Promise<void>;
    /**
     * Close the current session cleanly via `session/close`.
     * Not all agents support this method — failures are non-fatal.
     */
    closeSession(): Promise<void>;
    /**
     * Delete a session from the agent's session list via `session/delete`.
     * Requires `sessionCapabilities.delete` capability.
     * @param sessionId - The session ID to delete.
     */
    deleteSession(sessionId: string): Promise<void>;
    /**
     * Close the current session and create a new one with fresh context.
     * Attempts `session/close` before disposing (non-fatal if unsupported).
     * @returns The new session ID.
     */
    newSession(): Promise<string>;
    /**
     * List available sessions from the agent.
     * Requires `sessionCapabilities.list` capability.
     * @returns Array of session info objects.
     */
    listSessions(): Promise<SessionInfo[]>;
    /**
     * Switch to an existing session by ID.
     * Uses `session/resume` if available, falls back to `session/load`.
     * @param sessionId - The session ID to switch to.
     * @returns The session ID (same as input).
     */
    loadSession(sessionId: string): Promise<string>;
    /**
     * Set the current session mode via `session/set_mode`.
     * @param modeId - The mode ID to set (must be one of availableModes).
     * @returns void
     */
    setSessionMode(modeId: string): Promise<void>;
    /**
     * Set a session configuration option via `session/set_config_option`.
     * Select-type options take a value ID; boolean options take 'true'/'false'.
     * @param configId - The config option ID (e.g. "model").
     * @param value - The value ID, or 'true'/'false' for boolean options.
     * @returns The updated full set of config options.
     */
    setConfigOption(configId: string, value: string): Promise<SessionConfigOption[]>;
    /**
     * Restart the agent process and re-initialize the protocol.
     * Resumes the current session if one exists (session/resume or
     * session/load), otherwise creates a fresh session.
     */
    /**
     * True when the agent child process is running right now. `session`
     * alone lies — it is never cleared when the process dies, which made
     * /health report a dead bridge as healthy.
     */
    agentAlive(): boolean;
    restart(): Promise<void>;
    kill(): Promise<void>;
}
export {};
//# sourceMappingURL=acp-client.d.ts.map