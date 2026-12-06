import type { TopicBlueprint } from "./types";

export const SECURITY_BLUEPRINTS: TopicBlueprint[] = [
  /* ================================================================== */
  /* LINUX FUNDAMENTALS FOR HACKERS                                     */
  /* ================================================================== */
  {
    match: ["navigation", "file system layout", "filesystem", "fhs"],
    courseMatch: ["linux"],
    objectives: [
      "Explain the Linux Filesystem Hierarchy Standard (FHS) and the purpose of `/etc`, `/var`, `/proc`, `/sys`, `/tmp`, and `/usr`.",
      "Differentiate between absolute paths, relative paths, hard links, and symbolic links.",
      "Navigate directories and inspect file metadata, inodes, and disk mounts from the shell.",
      "Locate configuration files, logs, and volatile runtime artifacts during security investigations.",
    ],
    prerequisites: [
      "Basic familiarity with typing commands in a terminal window.",
      "Understanding of files, directories, and hierarchical folder trees.",
    ],
    foundation: `Unlike operating systems that assign separate drive letters (\`C:\\\`, \`D:\\\`), Linux unifies all storage devices, virtual kernel interfaces, and network mounts under a single rooted tree starting at \`/\`.

Key directories defined by the **Filesystem Hierarchy Standard (FHS)**:
| Directory | Purpose | Security & Investigation Relevance |
|---|---|---|
| \`/etc\` | Host-specific system configuration | Inspect \`/etc/passwd\`, \`/etc/sudoers\`, \`/etc/ssh/sshd_config\`, cron jobs |
| \`/var/log\` | Variable runtime logs | Primary source for \`auth.log\`, \`secure\`, \`syslog\`, web access logs |
| \`/proc\` | Virtual kernel & process filesystem | Inspect live process cmdlines (\`/proc/<pid>/cmdline\`) and open FDs |
| \`/tmp\`, \`/dev/shm\` | World-writable temporary & shared-memory dirs | Common staging locations for unauthorized payloads |
| \`/usr/local/bin\` | Locally compiled/installed executables | Check \`$PATH\` hijacking or shadowed binaries |`,
    architecture: `When you run \`ls -la /var/log\`, the shell resolves the path through the **Virtual File System (VFS)** layer in the kernel:

\`\`\`text
User Shell (bash/zsh)
   │  execve("/bin/ls", ...) + openat("/var/log")
   ▼
Linux Kernel VFS (dentry cache + inode table)
   ├── Disk-backed ext4/xfs (/var, /etc, /home) ──▶ Block Device Driver
   └── Pseudo-filesystems (/proc, /sys, /dev/shm) ─▶ Kernel Memory Structures
\`\`\`

Every file is represented by an **inode** containing permissions, ownership (UID/GID), timestamps (\`mtime\`, \`ctime\`, \`atime\`), and pointers to data blocks—while filenames live in directory entries pointing to that inode.`,
    demo: {
      scenario: "You are triaging a Linux bastion host and need to inspect recent authentication logs, verify where the `python3` binary resolves, and check `/tmp` for recently modified scripts.",
      environment: "Ubuntu 24.04 LTS / POSIX Shell (bash)",
      language: "bash",
      code: `# 1. Print current working directory and inspect FHS root
pwd && ls -ld /etc /var/log /proc /tmp

# 2. Resolve binary paths and check for symlinks
which python3 && readlink -f "$(which python3)"

# 3. Inspect inode metadata and timestamps on /etc/passwd
stat /etc/passwd

# 4. Find files modified in /tmp within the last 60 minutes
find /tmp -maxdepth 2 -type f -mmin -60 -ls 2>/dev/null`,
      expectedOutput: `/home/analyst
drwxr-xr-x 112 root root 4096 Dec  6 08:00 /etc
drwxr-xr-x  14 root root 4096 Dec  6 08:15 /var/log
dr-xr-xr-x 312 root root    0 Dec  6 07:55 /proc
drwxrwxrwt  12 root root 4096 Dec  6 09:10 /tmp
/usr/bin/python3
/usr/bin/python3.12
  File: /etc/passwd
  Size: 2841       Blocks: 8          IO Block: 4096   regular file
Access: (0644/-rw-r--r--)  Uid: (    0/    root)   Gid: (    0/    root)
Modify: 2026-12-01 11:20:04.000000000 +0000`,
      explanation: `1. \`ls -ld\` shows directory metadata without listing contents; note the \`t\` sticky bit on \`/tmp\` (\`drwxrwxrwt\`), which prevents users from deleting each other's files.
2. \`readlink -f\` follows symlinks to the canonical binary on disk.
3. \`stat\` exposes exact UID/GID ownership and nanosecond timestamps critical for forensic timelines.
4. \`find ... -mmin -60\` searches by modification time while \`2>/dev/null\` suppresses permission-denied noise.`,
    },
    industryApplication: `During incident response on production Linux servers, responders never rely on GUI file managers. They use \`find\`, \`stat\`, and \`/proc\` inspection over SSH to detect persistence in \`/etc/cron.d\`, deleted-but-open binaries via \`/proc/<pid>/exe\`, and unauthorized staging in \`/dev/shm\`.`,
    exercises: {
      beginner: "List all top-level directories under `/` and identify which ones are virtual filesystems (`df -hT`).",
      intermediate: "Use `find /etc -name '*.conf' -mtime -7` to locate configuration files modified in the last 7 days.",
      advanced: "Compare hard links vs. symbolic links by creating one of each with `ln` and `ln -s`, then inspecting their inode numbers with `ls -li`.",
      challenge: "Write a one-liner that lists the 10 largest files under `/var/log` sorted by size without descending into other mounted filesystems (`-xdev`).",
    },
    troubleshooting: [
      "**`cd` fails with 'No such file or directory'**: Check whether you used a relative path instead of a leading `/`.",
      "**Broken symlink**: `ls -l` shows the link target in red/disconnected; use `readlink -f` to verify whether the target exists.",
      "**Permission denied flooding output**: Redirect stderr (`2>/dev/null`) when running `find` as a non-root user.",
    ],
    bestPractice: {
      title: "Always Quote Paths & Use `-xdev` on Live Forensics",
      description:
        "Wrap shell variables in double quotes (`\"$path\"`) to handle spaces safely, and pass `-xdev` to `find` so searches do not traverse into `/proc` or network mounts.",
    },
    summary: `Linux organizes all disk and virtual kernel resources under a single \`/\` hierarchy governed by the FHS. Understanding inodes, symlinks, and virtual filesystems like \`/proc\` lets engineers and security analysts locate artifacts quickly and accurately.`,
    keyTakeaways: [
      "Every resource—disk, device, or kernel process—appears under `/` via the VFS.",
      "`/etc`, `/var/log`, `/proc`, and `/tmp` are the primary directories for system auditing.",
      "Inodes store metadata and permissions separately from directory filenames.",
    ],
  },
  {
    match: ["permissions", "ownership", "suid", "sgid", "acl"],
    courseMatch: ["linux"],
    objectives: [
      "Read and compute symbolic (`rwxr-xr-x`) and octal (`0755`, `4755`) Linux permission masks.",
      "Explain how `umask` controls default permissions on newly created files and directories.",
      "Audit special permission bits: SUID (`4000`), SGID (`2000`), and the Sticky Bit (`1000`).",
      "Apply least-privilege ownership (`chown`) and POSIX ACLs (`getfacl`/`setfacl`) safely.",
    ],
    prerequisites: [
      "Understanding of Linux users, groups, and basic directory navigation.",
    ],
    foundation: `Linux enforces discretionary access control (DAC) on every inode using three permission classes—**Owner (u)**, **Group (g)**, and **Others (o)**—each with Read (4), Write (2), and Execute (1) bits.

On directories, the bits have distinct meanings:
- **Read (\`r\`)**: List filenames inside the directory.
- **Write (\`w\`)**: Create, rename, or delete entries inside the directory (even if you don't own the file, unless the sticky bit is set).
- **Execute (\`x\`)**: Traverse (\`cd\`) into the directory and access known paths.

**Special Bits:**
- **SUID (\`4xxx\`, \`s\` in user execute)**: Executes a binary with the **file owner's** effective UID (e.g., \`/usr/bin/passwd\` runs as \`root\`). Misconfigured SUID binaries are a classic privilege-escalation vector.
- **SGID (\`2xxx\`, \`s\` in group execute)**: On binaries, runs with file group; on directories, new files inherit the parent directory's group.
- **Sticky Bit (\`1xxx\`, \`t\` in others execute)**: On \`/tmp\`, only the file owner or \`root\` can delete or rename a file.`,
    architecture: `When a process calls \`open("/etc/shadow", O_RDONLY)\`, the kernel checks credentials in strict order:

\`\`\`text
Process (eUID=1000, eGID=1000, groups=[1000, 27])
   │
   ▼  Kernel DAC Check against Inode (uid=0, gid=42, mode=0640)
   ├── Is eUID == 0 (root)? ──▶ Allow (unless capability/LSM blocks)
   ├── Is eUID == inode.uid? ─▶ Apply Owner bits (rw-)
   ├── Is GID in inode.gid? ──▶ Apply Group bits (r--)
   └── Otherwise ─────────────▶ Apply Other bits (---) ──▶ EACCES (Permission Denied)
\`\`\``,
    demo: {
      scenario: "Audit a server for SUID binaries owned by root and fix overly permissive SSH key permissions.",
      environment: "Linux POSIX Shell",
      language: "bash",
      code: `# 1. Fix SSH private key permissions (SSH refuses keys readable by group/others)
chmod 0600 ~/.ssh/id_ed25519
chmod 0700 ~/.ssh

# 2. Audit all SUID binaries on the root filesystem
find / -xdev -perm -4000 -type f -exec ls -ld {} + 2>/dev/null | head -n 10

# 3. Inspect effective umask for new files
umask`,
      expectedOutput: `-rwsr-xr-x 1 root root 59976 Feb  6  2024 /usr/bin/passwd
-rwsr-xr-x 1 root root 72712 Feb  6  2024 /usr/bin/sudo
-rwsr-xr-x 1 root root 35048 Feb  6  2024 /usr/bin/newgrp
0022`,
      explanation: `\`chmod 0600\` sets \`rw-------\` so only the owner can read/write the key. \`find / -xdev -perm -4000\` locates every SUID binary; any unexpected SUID binary (such as \`vim\`, \`find\`, or \`python\`) represents a critical privilege escalation risk.`,
    },
    industryApplication: `CIS Benchmarks for Linux require automated audits of world-writable files, unowned files (\`-nouser\`), and unauthorized SUID/SGID binaries before any host is promoted to production.`,
    exercises: {
      beginner: "Create a file, inspect its default permissions with `ls -l`, and explain how `umask 0022` produced them.",
      intermediate: "Create a shared team directory `/tmp/team` where new files automatically inherit the directory's group using SGID (`chmod 2770`).",
      advanced: "Audit `/usr/bin` for any SUID or SGID binaries and cross-check why each one needs elevated privileges.",
      challenge: "Write a shell check that fails with exit code 1 if any file in `~/.ssh` is readable or writable by `group` or `others`.",
    },
    troubleshooting: [
      "**`chmod 777` anti-pattern**: Never use `777` to fix permission errors; identify the owning service user/group and grant `0640` or `0750`.",
      "**Directory missing `+x`**: A user with `r--` on a directory can list names but gets `Permission denied` when reading files inside.",
    ],
    bestPractice: {
      title: "Enforce Least Privilege & Never `chmod 777`",
      description:
        "Grant the minimum permission mask required (`0640` for configs, `0600` for secrets/keys, `0750` for service directories) and audit SUID binaries regularly.",
    },
    summary: `Linux DAC permissions (\`u/g/o\` + SUID/SGID/Sticky) govern every file and directory access in the kernel. Mastering octal masks, \`umask\`, and SUID auditing prevents both accidental lockouts and privilege-escalation vulnerabilities.`,
    keyTakeaways: [
      "Directory execute (`x`) controls traversal; write (`w`) controls entry creation/deletion.",
      "SUID (`4000`) executes with the file owner's UID and must be strictly audited.",
      "Secrets and SSH private keys require `0600` permissions.",
    ],
  },
  {
    match: ["grep", "sed", "awk", "jq", "log streams", "redirection"],
    courseMatch: ["linux"],
    objectives: [
      "Chain commands using POSIX pipes (`|`), stdout/stderr redirection (`>`, `2>&1`), and exit codes (`$?`).",
      "Filter, transform, and aggregate multi-gigabyte log files using `grep`, `sed`, `awk`, and `jq` without loading them into memory.",
      "Compute top-N offender IP addresses and status-code distributions directly from raw access logs.",
    ],
    prerequisites: [
      "Familiarity with Linux directories and viewing files (`cat`, `less`, `head`).",
    ],
    foundation: `Every Linux process starts with three standard file descriptors:
- **FD 0 (\`stdin\`)**: Standard input.
- **FD 1 (\`stdout\`)**: Normal program output.
- **FD 2 (\`stderr\`)**: Diagnostic and error messages.

Pipes (\`|\`) connect the \`stdout\` of one process directly to the \`stdin\` of the next through an in-memory kernel ring buffer (typically 64 KB). Because data streams line by line, \`grep | awk | sort | uniq -c\` can analyze gigabytes of logs with minimal RAM.`,
    architecture: `\`\`\`text
auth.log ──▶ [ grep "Failed password" ] ──(pipe)──▶ [ awk '{print $(NF-3)}' ] ──(pipe)──▶ [ sort | uniq -c | sort -nr ]
                 FD 1 -> kernel pipe                   FD 0 <- pipe, FD 1 -> pipe              Top offending IPs
\`\`\``,
    demo: {
      scenario: "Extract the top 5 source IP addresses causing SSH authentication failures from `/var/log/auth.log`.",
      environment: "Linux POSIX Shell (GNU grep, awk, sort, uniq)",
      language: "bash",
      code: `# Stream, filter, extract IP field, count, and rank top 5
grep -E "Failed password for" /var/log/auth.log \\
  | awk '{for(i=1;i<=NF;i++) if($i=="from") print $(i+1)}' \\
  | sort \\
  | uniq -c \\
  | sort -nr \\
  | head -n 5`,
      expectedOutput: `    412 198.51.100.44
    189 203.0.113.17
     47 192.0.2.88`,
      explanation: `\`grep -E\` filters matching lines; \`awk\` dynamically locates the \`from\` token and prints the following IP (handling both valid and invalid usernames cleanly); \`sort | uniq -c\` counts contiguous duplicates; \`sort -nr | head -n 5\` ranks numerically descending.`,
    },
    industryApplication: `When a production API suffers a credential-stuffing spike or 502 surge before logs finish indexing in a SIEM, SREs and incident responders use \`awk\` and \`jq\` pipelines directly on ingress nodes to isolate offending ASNs and user agents in seconds.`,
    exercises: {
      beginner: "Count how many lines in `/var/log/syslog` contain `error` case-insensitively (`grep -ic`).",
      intermediate: "Use `awk` to print only HTTP 5xx status codes and request paths from an Nginx access log.",
      advanced: "Parse a JSON-lines log file with `jq -r 'select(.status >= 500) | [.timestamp, .path] | @tsv'`.",
      challenge: "Build a single pipeline that exits non-zero if any IP exceeds 100 failed SSH attempts in the current log.",
    },
    troubleshooting: [
      "**`uniq -c` misses duplicates**: `uniq` only collapses *adjacent* identical lines—always `sort` before `uniq`.",
      "**`sed -i` portability**: GNU `sed -i` differs from macOS/BSD `sed -i ''`; test in-place edits on a copy first.",
    ],
    bestPractice: {
      title: "Anchor Fields Dynamically in `awk`",
      description:
        "Prefer matching field labels (e.g., `if ($i == \"from\") print $(i+1)`) over hardcoded column numbers like `$11`, because log formats shift when optional tokens appear.",
    },
    summary: `POSIX text pipelines let you stream, filter, and aggregate arbitrary log volumes with O(1) memory overhead using \`grep\`, \`sed\`, \`awk\`, and \`jq\`.`,
    keyTakeaways: [
      "Pipes connect `stdout` to `stdin` via kernel buffers for streaming efficiency.",
      "Always `sort` before `uniq -c` when aggregating counts.",
      "Use `jq` for structured JSON logs instead of brittle regexes.",
    ],
  },
  {
    match: ["processes", "signals", "systemd", "ssh hardening", "firewall"],
    courseMatch: ["linux"],
    objectives: [
      "Inspect process trees, parent-child relationships (`ps auxf`, `pstree`), and open sockets (`ss -tulnp`).",
      "Send POSIX signals (`SIGTERM`, `SIGKILL`, `SIGHUP`) safely and understand zombie vs. orphan processes.",
      "Manage and inspect `systemd` unit files, service status, and `journalctl` logs.",
      "Harden OpenSSH (`PermitRootLogin no`, `PasswordAuthentication no`) and verify host firewall rules.",
    ],
    prerequisites: [
      "Understanding of Linux permissions and shell pipelines.",
    ],
    foundation: `Every running program is a process identified by a **PID** and linked to a parent **PPID** (ultimately rooted at PID 1, \`systemd\`).

- **\`SIGTERM\` (15)**: Polite termination request allowing the process to flush buffers and close sockets cleanly.
- **\`SIGKILL\` (9)**: Uncatchable kernel termination—use only as a last resort because it skips cleanup handlers.
- **\`SIGHUP\` (1)**: Traditionally hangup; daemons like \`nginx\` and \`sshd\` use it to reload configuration without dropping active connections.

**Systemd & Sockets:** Modern Linux hosts manage long-running daemons via \`systemd\` unit files in \`/etc/systemd/system/\` and expose listening TCP/UDP sockets inspected via \`ss -tulnp\`.`,
    architecture: `\`\`\`text
PID 1 (systemd)
 ├── sshd (PID 812) ──▶ sshd: analyst@pts/0 ──▶ bash (PID 2410)
 ├── nginx (PID 904) ──▶ worker processes (PIDs 905, 906)
 └── suspicious? (/tmp/.kworker, PPID=1) ◀── Inspect with: ps -ef & ss -tulnp
\`\`\``,
    demo: {
      scenario: "Inspect listening network services, verify `sshd` hardening settings, and query recent SSH logs via `journalctl`.",
      environment: "Linux with systemd & OpenSSH",
      language: "bash",
      code: `# 1. List all listening TCP/UDP ports and owning processes
ss -tulnp

# 2. Validate sshd effective configuration without restarting the daemon
sudo sshd -T | grep -E "^(permitrootlogin|passwordauthentication|pubkeyauthentication)"

# 3. Inspect recent sshd unit logs
journalctl -u ssh -n 20 --no-pager`,
      expectedOutput: `Netid State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
tcp   LISTEN 0      128    0.0.0.0:22         0.0.0.0:*        users:(("sshd",pid=812,fd=3))
permitrootlogin no
passwordauthentication no
pubkeyauthentication yes`,
      explanation: `\`ss -tulnp\` replaces legacy \`netstat\` and reads socket state directly from kernel netlink. \`sshd -T\` prints the effective compiled SSH daemon configuration so you can verify hardening before reloading.`,
    },
    industryApplication: `Before exposing any cloud bastion or Kubernetes node, DevSecOps pipelines validate \`sshd -T\`, confirm only expected ports appear in \`ss -tulnp\`, and configure \`systemd\` units with \`NoNewPrivileges=yes\` and \`ProtectSystem=strict\`.`,
    exercises: {
      beginner: "Run `ps aux --sort=-%mem | head -n 10` to identify the top memory-consuming processes.",
      intermediate: "Use `ss -tulnp` to map every listening port on your host to its `systemd` unit.",
      advanced: "Write a hardened `systemd` service unit with `User=appuser`, `Restart=on-failure`, and `NoNewPrivileges=yes`.",
      challenge: "Investigate a simulated rogue listener bound to `0.0.0.0:4444`: trace its PPID, binary path in `/proc/<pid>/exe`, and terminate it cleanly.",
    },
    troubleshooting: [
      "**Locking yourself out over SSH**: Always test `sshd -t` and keep an active root/console session open before restarting `sshd`.",
      "**Port still in use after `kill -9`**: Check for `TIME_WAIT` sockets or child workers still holding the listening FD.",
    ],
    bestPractice: {
      title: "Prefer `SIGTERM` and Validate `sshd -t` Before Reloading",
      description:
        "Send `SIGTERM` before `SIGKILL` to avoid corrupting state, and always run `sshd -t` before reloading SSH configuration on remote servers.",
    },
    summary: `Managing Linux processes, signals, ` + "`systemd`" + ` units, and listening sockets gives you complete visibility into what is running on a host and how it is exposed to the network.`,
    keyTakeaways: [
      "Use `ss -tulnp` to audit listening ports and their owning processes.",
      "Always send `SIGTERM` (15) before `SIGKILL` (9).",
      "Verify `sshd -T` and disable password/root SSH logins on internet-facing hosts.",
    ],
  },

  /* ================================================================== */
  /* PYTHON FOR SECURITY ANALYSTS                                       */
  /* ================================================================== */
  {
    match: ["why python", "environment setup", "venv", "linters", "log parser", "syslog"],
    courseMatch: ["python for security"],
    objectives: [
      "Create isolated Python virtual environments (`venv`) with pinned dependencies to prevent supply-chain and system-Python conflicts.",
      "Normalize heterogeneous syslog and JSON event lines into a consistent typed schema.",
      "Stream large log files line-by-line without exhausting workstation RAM.",
    ],
    prerequisites: [
      "Basic command-line navigation and familiarity with variables and loops.",
    ],
    foundation: `Security analysts frequently write quick scripts during live incidents. Without isolated virtual environments (\`venv\`), installing packages globally can break OS tools (\`apt\`, \`yum\`) or introduce conflicting library versions.

When parsing security logs, always **stream** files using a context manager (\`with open(...) as f:\`) rather than calling \`.read()\`. A 4 GB firewall log will crash a script that reads everything into a single string, whereas line-by-line iteration runs in constant O(1) memory.`,
    architecture: `\`\`\`text
Raw Syslog / JSON Lines ──▶ [ Line Iterator (O(1) RAM) ] ──▶ [ Schema Normalizer (dataclass) ] ──▶ [ Triage / Alert Sink ]
\`\`\`

Normalizing events into a \`@dataclass\` (timestamp, source_ip, event_type, outcome) decouples downstream detection logic from raw vendor log formatting.`,
    demo: {
      scenario: "Normalize mixed JSON-lines authentication events into a clean Python dataclass stream and count failed logins.",
      environment: "Python 3.12+ (stdlib json, dataclasses, pathlib)",
      language: "python",
      code: `from collections import Counter
from dataclasses import dataclass
import json

@dataclass(frozen=True)
class AuthEvent:
    timestamp: str
    src_ip: str
    user: str
    status: str

SAMPLE_LINES = [
    '{"ts":"2026-12-06T09:00:01Z","ip":"203.0.113.10","user":"admin","status":"fail"}',
    '{"ts":"2026-12-06T09:00:04Z","ip":"203.0.113.10","user":"admin","status":"fail"}',
    '{"ts":"2026-12-06T09:00:09Z","ip":"198.51.100.5","user":"priya","status":"ok"}',
]

failures = Counter()
for raw in SAMPLE_LINES:
    rec = json.loads(raw)
    ev = AuthEvent(rec["ts"], rec["ip"], rec["user"], rec["status"])
    if ev.status == "fail":
        failures[ev.src_ip] += 1

print("Failed attempts by IP:", dict(failures))`,
      expectedOutput: `Failed attempts by IP: {'203.0.113.10': 2}`,
      explanation: `Each JSON line is parsed independently, mapped to an immutable \`AuthEvent\`, and aggregated using \`collections.Counter\`. Replacing \`SAMPLE_LINES\` with \`open(path, encoding="utf-8")\` scales to multi-gigabyte files.`,
    },
    industryApplication: `SOC engineering teams build lightweight Python normalizers to convert raw firewall, Okta, and Linux \`auditd\` logs into Elastic Common Schema (ECS) or OCSF events before ingestion.`,
    exercises: {
      beginner: "Create a virtual environment with `python3 -m venv .venv` and verify `which python` points inside `.venv`.",
      intermediate: "Extend `AuthEvent` to safely skip malformed JSON lines (`try/except json.JSONDecodeError`) and log a warning count.",
      advanced: "Add CIDR subnet grouping using Python's `ipaddress.ip_network` to aggregate failures by `/24` prefix.",
      challenge: "Write a streaming parser that reads a 100k-line log and outputs the top 5 users targeted by failed logins in under 1 second.",
    },
    troubleshooting: [
      "**`UnicodeDecodeError` on binary log bytes**: Open raw logs with `errors='replace'` so corrupt bytes don't abort an investigation.",
      "**Global `pip install` errors (PEP 668)**: Always activate a `.venv` before installing third-party packages.",
    ],
    bestPractice: {
      title: "Stream Logs & Isolate Environments with `venv`",
      description:
        "Never load entire log files into memory with `.read()`; iterate line-by-line and pin dependencies inside a project `.venv`.",
    },
    summary: `Isolated Python environments and streaming dataclass normalizers form the foundation for reliable, repeatable security automation.`,
    keyTakeaways: [
      "Use `python3 -m venv .venv` to isolate dependencies.",
      "Iterate files line-by-line for O(1) memory usage on multi-GB logs.",
      "Normalize raw logs into typed dataclasses before running detection logic.",
    ],
  },

  /* ================================================================== */
  /* OFFENSIVE WEB APP TESTING                                          */
  /* ================================================================== */
  {
    match: ["sql injection", "xss", "idor", "ssrf", "csrf", "jwt", "oauth", "chaining bugs", "pentest report", "owasp", "recon"],
    courseMatch: ["offensive web"],
    objectives: [
      "Explain the root cause of injection, broken access control (IDOR), XSS, SSRF, and authentication flaws.",
      "Trace how untrusted HTTP input reaches SQL parsers, DOM sinks, or internal metadata endpoints.",
      "Construct safe proof-of-concept validation requests inside an authorized lab scope.",
      "Implement and verify the exact server-side remediation (parameterized queries, output encoding, object-level authz).",
    ],
    prerequisites: [
      "Understanding of HTTP methods, headers, cookies, and JSON APIs.",
    ],
    foundation: `Web vulnerabilities arise when **untrusted user-controlled data crosses a trust boundary without context-aware validation or parameterization**:
- **SQL Injection (CWE-89):** String-concatenating user input into SQL lets input alter the query's AST. **Fix:** Parameterized prepared statements.
- **XSS (CWE-79):** Rendering unescaped user input into HTML/JS contexts executes attacker scripts in the victim's origin. **Fix:** Context-aware escaping + strict CSP.
- **IDOR / Broken Object-Level Auth (OWASP API1):** Changing \`/api/orders/1042\` to \`/api/orders/1043\` succeeds because the server checks authentication ("who are you?") but not authorization ("do you own order 1043?").
- **SSRF (CWE-918):** Server fetches a user-supplied URL, allowing access to internal \`169.254.169.254\` metadata or private microservices.`,
    architecture: `\`\`\`text
Attacker / Client ──(Untrusted Input)──▶ API Handler
                                            ├── Vulnerable: f"SELECT * FROM users WHERE id = {uid}"
                                            └── Remediated: cursor.execute("SELECT * FROM users WHERE id = %s", (uid,))
\`\`\``,
    demo: {
      scenario: "Contrast a vulnerable string-formatted SQL lookup against a parameterized query in Python/SQLite.",
      environment: "Python 3.12 (sqlite3 stdlib)",
      language: "python",
      code: `import sqlite3

conn = sqlite3.connect(":memory:")
conn.execute("CREATE TABLE users (id INTEGER, username TEXT, role TEXT)")
conn.execute("INSERT INTO users VALUES (1, 'alice', 'user'), (2, 'admin', 'admin')")

malicious_input = "' OR '1'='1"

# 1. Vulnerable concatenation (DO NOT USE)
vuln_rows = conn.execute(f"SELECT username, role FROM users WHERE username = '{malicious_input}'").fetchall()
print("Vulnerable query returned:", vuln_rows)

# 2. Safe parameterized query
safe_rows = conn.execute("SELECT username, role FROM users WHERE username = ?", (malicious_input,)).fetchall()
print("Parameterized query returned:", safe_rows)`,
      expectedOutput: `Vulnerable query returned: [('alice', 'user'), ('admin', 'admin')]
Parameterized query returned: []`,
      explanation: `In the vulnerable query, \`' OR '1'='1\` alters SQL syntax so \`WHERE\` evaluates true for every row. In the parameterized query, the database treats the input strictly as a literal string value, returning \`[]\`.`,
    },
    industryApplication: `Application security teams combine automated DAST/SAST scans with manual business-logic testing for IDOR, SSRF, and JWT \`alg=none\` or key-confusion bugs prior to major releases.`,
    exercises: {
      beginner: "Explain why input blacklisting (`replace('OR', '')`) fails to stop SQL injection compared to prepared statements.",
      intermediate: "Inspect a sample `/api/invoices/:id` handler and add an ownership check (`invoice.owner_id == current_user.id`).",
      advanced: "Design an SSRF allowlist validator that resolves DNS first, rejects RFC1918/link-local IPs (`169.254.0.0/16`), and disables HTTP redirects.",
      challenge: "Write a concise pentest finding report containing Severity (CVSS), Reproduction Steps, Impact, and Concrete Remediation for an IDOR vulnerability.",
    },
    troubleshooting: [
      "**Testing outside authorized scope**: Always verify target hostnames and IP ranges against the engagement Rules of Engagement before running active scanners.",
      "**Relying on client-side validation**: Browser/React validation only helps UX; security controls must run on the server.",
    ],
    bestPractice: {
      title: "Parameterize Queries & Enforce Object-Level Authorization",
      description:
        "Never concatenate untrusted input into SQL, shell, or HTML sinks, and enforce `owner_id == current_user.id` on every resource endpoint.",
    },
    summary: `Most critical web vulnerabilities stem from mixing untrusted data with control syntax or omitting object-level authorization checks. Parameterization, strict allowlists, and defense-in-depth eliminate entire bug classes.`,
    keyTakeaways: [
      "Prepared statements separate SQL code from data at the parser level.",
      "Authentication proves identity; object-level authorization proves ownership.",
      "SSRF defenses must validate resolved IP addresses, not just hostname strings.",
    ],
  },

  /* ================================================================== */
  /* THREAT HUNTING WITH SIGMA & SOC TRIAGE                             */
  /* ================================================================== */
  {
    match: ["sigma", "triage", "siem", "threat", "escalation", "containment", "correlation", "false-positive"],
    objectives: [
      "Author portable, detection-as-code rules in Sigma YAML targeting process creation and network telemetry.",
      "Differentiate true-positive attacker behaviors from benign administrative noise to tune false positives.",
      "Reconstruct an attack timeline across endpoint process trees, DNS queries, and authentication logs.",
      "Write clear, actionable incident escalation handoffs with containment recommendations.",
    ],
    prerequisites: [
      "Basic understanding of Windows/Linux process execution and log formats.",
    ],
    foundation: `**Detection-as-Code** treats security rules like software: versioned in Git, peer-reviewed, and tested against replay captures before deployment. **Sigma** is an open, vendor-neutral YAML format that compiles into SIEM queries (Splunk, Elastic, Sentinel).

Effective SOC triage follows a structured loop:
1. **Validate Telemetry:** Confirm the alert isn't a parser artifact or benign scheduled task.
2. **Enrich Context:** Check parent process (\`ParentImage\`), command-line flags, user privilege, and destination IP reputation.
3. **Correlate:** Pivot ±15 minutes around the event across endpoint, DNS, and auth logs.
4. **Contain & Escalate:** Isolate compromised hosts or revoke sessions before writing the handoff.`,
    architecture: `\`\`\`text
Sigma YAML Rule (Git) ──▶ [ CI Validation + Replay PCAP/EVTX ] ──▶ [ SIEM Compiler ] ──▶ Live Alert Queue
                                                                                              │
                                              ┌───────────────────────────────────────────────┘
                                              ▼
                                 SOC Triage (Enrich -> Correlate -> Contain/Escalate)
\`\`\``,
    demo: {
      scenario: "Author a Sigma detection rule that flags suspicious encoded PowerShell execution while filtering out a known legitimate IT inventory script.",
      environment: "Sigma YAML v2 / Detection Engineering",
      language: "yaml",
      code: `title: Encoded PowerShell Execution Outside Approved Inventory
id: 9b4e1c2a-7d3f-4e8b-a1c0-3f5e7d9b2c1a
status: experimental
description: Detects powershell.exe invoked with -EncodedCommand excluding signed IT inventory tooling.
logsource:
  category: process_creation
  product: windows
detection:
  selection_img:
    Image|endswith:
      - '\\powershell.exe'
      - '\\pwsh.exe'
  selection_cli:
    CommandLine|contains:
      - ' -enc '
      - ' -EncodedCommand '
  filter_inventory:
    ParentImage|endswith: '\\ITInventoryAgent.exe'
  condition: selection_img and selection_cli and not filter_inventory
falsepositives:
  - Legitimate administrative automation scripts using base64 arguments
level: high`,
      expectedOutput: `Valid Sigma rule:
  logsource: windows/process_creation
  condition: (selection_img AND selection_cli AND NOT filter_inventory)
  severity: high`,
      explanation: `Separating \`selection_img\`, \`selection_cli\`, and \`filter_inventory\` keeps the rule readable and easy to tune without weakening the core detection.`,
    },
    industryApplication: `Enterprise detection engineering teams store hundreds of Sigma rules in Git, run automated false-positive replay tests on every PR, and compile them across multi-cloud SIEMs.`,
    exercises: {
      beginner: "Identify the three mandatory sections of a Sigma rule (`title`, `logsource`, `detection`).",
      intermediate: "Modify the Sigma rule above to also exclude a specific signed service account `User: 'NT AUTHORITY\\\\SYSTEM'` when spawned by `services.exe`.",
      advanced: "Design a correlation checklist for a triage analyst investigating an alert where `whoami.exe` was spawned by `w3wp.exe` (IIS).",
      challenge: "Write a 5-bullet incident escalation summary for a confirmed credential-dumping alert including Timeline, Affected Assets, IoCs, Containment Taken, and Next Steps.",
    },
    troubleshooting: [
      "**Over-broad `filter_` clauses**: Filtering by `CommandLine|contains: 'admin'` can blind the detection; filter on exact signed parent paths or hashes.",
      "**Missing field mappings**: Verify your SIEM's field names (`Image` vs `process.executable`) in the Sigma backend pipeline.",
    ],
    bestPractice: {
      title: "Tune Filters on Provenance, Not String Substrings",
      description:
        "Exclude known-good software using signed parent paths or verified hashes rather than broad command-line substrings that attackers can mimic.",
    },
    summary: `Detection-as-code with Sigma and structured SOC triage turn noisy raw telemetry into high-signal, reproducible security investigations.`,
    keyTakeaways: [
      "Sigma separates detection logic from vendor-specific SIEM query languages.",
      "Always correlate parent-child process trees during triage.",
      "Tune false positives narrowly using provenance rather than broad exclusions.",
    ],
  },
];
