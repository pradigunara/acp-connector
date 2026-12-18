import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { log } from './logger.js';
export const defaultConfigPath = resolve(process.cwd(), 'acp-connector.jsonc');
const REQUIRED_FIELDS = {
    agentCmd: 'string',
};
export function stripJsonc(text) {
    let out = '';
    let i = 0;
    let inString = false;
    let stringChar = '';
    while (i < text.length) {
        const ch = text[i];
        const next = text[i + 1];
        if (inString) {
            out += ch;
            if (ch === '\\') {
                out += next ?? '';
                i += 2;
                continue;
            }
            if (ch === stringChar)
                inString = false;
            i += 1;
            continue;
        }
        if (ch === '"' || ch === "'") {
            inString = true;
            stringChar = ch;
            out += ch;
            i += 1;
            continue;
        }
        if (ch === '/' && next === '/') {
            while (i < text.length && text[i] !== '\n')
                i += 1;
            continue;
        }
        if (ch === '/' && next === '*') {
            i += 2;
            while (i < text.length && !(text[i] === '*' && text[i + 1] === '/'))
                i += 1;
            i += 2;
            continue;
        }
        out += ch;
        i += 1;
    }
    return out.replace(/,(\s*[}\]])/g, '$1');
}
function validateConfig(config) {
    if (config === null || typeof config !== 'object' || Array.isArray(config)) {
        throw new Error('config must be a JSON object');
    }
    const obj = config;
    for (const [field, expectedType] of Object.entries(REQUIRED_FIELDS)) {
        if (obj[field] === undefined || obj[field] === null) {
            throw new Error(`config is missing required field: ${field}`);
        }
        if (typeof obj[field] !== expectedType) {
            throw new Error(`config field "${field}" must be of type ${expectedType}`);
        }
    }
    // Must have either a messaging platform or a headless channel
    // (HTTP API or A2A network) — otherwise the bridge has no inputs.
    const hasPlatforms = obj.platforms && typeof obj.platforms === 'object';
    const hasLegacy = typeof obj.telegramToken === 'string';
    const hasHeadless = obj.http?.enabled === true ||
        obj.a2a?.enabled === true;
    if (!hasPlatforms && !hasLegacy && !hasHeadless) {
        throw new Error('config must have either platforms.telegram.token, telegramToken, http.enabled, or a2a.enabled');
    }
}
function migrateLegacyConfig(config) {
    if (config.telegramToken && !config.platforms?.telegram) {
        log.warn('⚠️ telegramToken at root is deprecated. Move to platforms.telegram.token.');
        config.platforms = config.platforms || {};
        config.platforms.telegram = {
            token: config.telegramToken,
            allowedChatIds: config.allowedChatIds || [],
        };
    }
    // Ensure allowedChatIds exists in platforms.telegram
    if (config.platforms?.telegram && !config.platforms.telegram.allowedChatIds) {
        config.platforms.telegram.allowedChatIds = [];
    }
    return config;
}
export function loadConfig(path = defaultConfigPath) {
    if (!existsSync(path))
        return null;
    const raw = readFileSync(path, 'utf8');
    const stripped = stripJsonc(raw);
    if (stripped.trim() === '')
        return null;
    let parsed;
    try {
        parsed = JSON.parse(stripped);
    }
    catch (err) {
        throw new Error(`Invalid config JSON in ${path}: ${err.message}`);
    }
    validateConfig(parsed);
    return migrateLegacyConfig(parsed);
}
export function saveConfig(config, path = defaultConfigPath) {
    if (config === null || config === undefined) {
        throw new Error('saveConfig: config cannot be null or undefined');
    }
    if (typeof config !== 'object' || Array.isArray(config)) {
        throw new Error('saveConfig: config must be an object');
    }
    const json = JSON.stringify(config, null, 2);
    writeFileSync(path, `${json}\n`, { encoding: 'utf8', mode: 0o600 });
    try {
        chmodSync(path, 0o600);
    }
    catch {
        // best-effort: tighten pre-existing files; creation mode covers new ones
    }
}
//# sourceMappingURL=config.js.map