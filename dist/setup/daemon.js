import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
const SERVICE_NAME = 'assistant';
/** systemd --user unit (Linux). */
export function buildSystemdUnit(opts) {
    return `[Unit]
Description=Personal AI assistant (acp-connector)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${opts.targetDir}
ExecStart=${opts.command}
Restart=on-failure
RestartSec=10

[Install]
WantedBy=default.target
`;
}
/** launchd plist (macOS). Installed under ~/Library/LaunchAgents. */
export function buildLaunchdPlist(opts) {
    const [bin, ...args] = opts.command.split(' ');
    const argv = [bin, ...args].map((a) => `    <string>${a}</string>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.assistant.acp-connector</string>
  <key>ProgramArguments</key>
  <array>
${argv}
  </array>
  <key>WorkingDirectory</key>
  <string>${opts.targetDir}</string>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${opts.targetDir}/assistant.log</string>
  <key>StandardErrorPath</key>
  <string>${opts.targetDir}/assistant.log</string>
</dict>
</plist>
`;
}
/**
 * Task Scheduler command line (Windows). Returned as a single string so the
 * caller can print it verbatim if schtasks fails.
 */
export function buildSchtasksCommand(opts) {
    const tr = `cmd /c "cd /d ${opts.targetDir} && ${opts.command}"`;
    return `schtasks /Create /TN "Assistant" /SC ONLOGON /RL LIMITED /F /TR "${tr}"`;
}
const defaultExec = (cmd) => execSync(cmd, { stdio: 'inherit' });
/**
 * Install autostart via the OS-native mechanism. Injectable `exec`/`write`
 * keep tests off the system. Throws on unsupported platforms or failures;
 * the wizard catches and prints manual instructions.
 */
export function installDaemon(platform, opts, exec = defaultExec, home = homedir()) {
    switch (platform) {
        case 'linux': {
            const dir = join(home, '.config', 'systemd', 'user');
            mkdirSync(dir, { recursive: true });
            const unitPath = join(dir, `${SERVICE_NAME}.service`);
            writeFileSync(unitPath, buildSystemdUnit(opts), { mode: 0o600 });
            exec('systemctl --user daemon-reload');
            exec(`systemctl --user enable --now ${SERVICE_NAME}.service`);
            // Best-effort: linger keeps the user service alive without a login.
            // USER comes from the environment — only interpolate it when it
            // matches a strict username charset so it can't inject shell syntax.
            const user = process.env.USER ?? '';
            if (/^[a-zA-Z0-9._-]+$/.test(user)) {
                try {
                    exec(`loginctl enable-linger ${user}`);
                }
                catch {
                    /* non-fatal */
                }
            }
            return { mechanism: 'systemd --user', detail: unitPath };
        }
        case 'darwin': {
            const dir = join(home, 'Library', 'LaunchAgents');
            mkdirSync(dir, { recursive: true });
            const plistPath = join(dir, 'com.assistant.acp-connector.plist');
            writeFileSync(plistPath, buildLaunchdPlist(opts), { mode: 0o600 });
            exec(`launchctl unload ${plistPath} 2>/dev/null || true`);
            exec(`launchctl load -w ${plistPath}`);
            return { mechanism: 'launchd', detail: plistPath };
        }
        case 'win32': {
            exec(buildSchtasksCommand(opts));
            return { mechanism: 'Task Scheduler', detail: 'Task "Assistant" (ONLOGON)' };
        }
        default:
            throw new Error(`Unsupported platform for autostart: ${platform}`);
    }
}
//# sourceMappingURL=daemon.js.map