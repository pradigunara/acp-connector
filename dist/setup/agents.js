import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
export const KNOWN_AGENTS = [
    {
        bin: 'devin',
        name: 'Devin',
        installUrl: 'https://docs.devin.ai/cli',
        // `devin -- <prompt>` starts an interactive session with the prompt already
        // loaded — ideal for the setup handoff (agent stays interactive after).
        nonInteractiveArgs: (prompt) => ['--', prompt],
        loginHints: ['.config/devin', '.devin'],
        agentCmd: 'devin acp',
    },
    {
        bin: 'claude',
        name: 'Claude Code',
        installUrl: 'https://docs.anthropic.com/en/docs/claude-code',
        nonInteractiveArgs: (prompt) => ['-p', prompt],
        loginHints: ['.claude', '.claude.json'],
        agentCmd: 'claude acp',
    },
    {
        bin: 'opencode',
        name: 'OpenCode',
        installUrl: 'https://opencode.ai/docs/',
        nonInteractiveArgs: (prompt) => ['run', prompt],
        loginHints: ['.local/share/opencode', '.config/opencode'],
        agentCmd: 'opencode acp',
    },
    {
        bin: 'agy',
        name: 'Antigravity',
        installUrl: 'https://antigravity.dev/',
        nonInteractiveArgs: (prompt) => ['-p', prompt],
        loginHints: ['.config/agy', '.agy'],
        agentCmd: 'agy acp',
    },
    {
        bin: 'pi',
        name: 'pi',
        installUrl: 'https://github.com/Badhansen/pi',
        nonInteractiveArgs: (prompt) => ['-p', prompt],
        loginHints: ['.config/pi'],
        agentCmd: 'pi acp',
    },
];
/**
 * Default PATH lookup: `which` on POSIX, `where` on Windows.
 * Returns the first resolved path or null. Injectable for tests.
 */
export function defaultWhich(platform = process.platform) {
    // Lazily imported so tests never spawn processes.
    return (bin) => {
        try {
            const cmd = platform === 'win32' ? `where ${bin}` : `which ${bin}`;
            const out = execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
            return parseWhichOutput(out);
        }
        catch {
            return null;
        }
    };
}
/**
 * Parse `which`/`where` stdout into the first resolved path.
 * `where` may print several matches; empty output → null.
 */
export function parseWhichOutput(output) {
    const first = output
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0);
    return first ?? null;
}
/**
 * Scan PATH for every known agent. `exists` checks login-hint paths and is
 * injectable for tests.
 */
export function detectAgents(which, exists = existsSync, home = homedir()) {
    const found = [];
    for (const spec of KNOWN_AGENTS) {
        const path = which(spec.bin);
        if (!path)
            continue;
        const looksLoggedIn = spec.loginHints.some((hint) => exists(join(home, hint)));
        found.push({ spec, path, looksLoggedIn });
    }
    return found;
}
//# sourceMappingURL=agents.js.map