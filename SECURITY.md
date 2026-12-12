# Security Policy

## Supported versions

Security fixes go to the latest release. Installed copies find a new version by themselves once a
day (see below).

## Current trust boundary

The app provides application-level workspace checks, explicit tool approval, CAS
file writes, endpoint validation, local audit events, and a staged sandbox that never changes the
workspace directly. The staged sandbox is a review boundary, not an operating-system security
boundary: the commands it runs have the current user's access to files and the network.

In particular:

- Do not use YOLO in an untrusted repository. YOLO auto-authorizes sandbox commands (which keep the
  user's file and network access, see below), Git, Web, file-management, Todo, and memory
  operations, but rejects host `run_process` execution.
- `run_process` executes non-interactive host processes with the current Windows user's authority.
  It is not contained by the workspace path. ASK and WORKSPACE require one-time approval, while YOLO
  rejects it. It accepts no stdin or caller-supplied environment, captures bounded output,
  requires the discovered executable SHA-256 in direct mode, and binds the process
  tree to a resource-limited Windows Job Object before it begins running. Direct mode requires an
  absolute executable path; PowerShell and CMD are explicit command modes. Job Objects provide
  termination and resource limits, not filesystem, registry, credential, or network isolation.
  Background jobs reuse this launch contract, remain bounded and stdin-closed, and are marked
  `interrupted` on runtime restart rather than reattaching to a durable PID. They do not provide
  PTY, stdin, or daemon reattachment.
- `run_sandbox` is the preferred command tool. It runs structured `argv` (no shell interpolation)
  in a private copy of the workspace, with bounded output, time and process tree, and returns a
  complete change manifest; the real workspace is never written. The copy and the command keep the
  current Windows user's access to the rest of the file system, the registry and the network, so
  the sandbox is a review boundary rather than isolation. The former Docker backend is disabled.
  Details and limits are in `docs/SANDBOX.md`.
- Outside content that talks to the agent (known phrasings in English and Chinese, in the output of a
  web tool, a document, a command or an MCP tool; not in the folder's code files) takes back what was
  allowed for the conversation and its team, makes every further step of that turn ask whatever the
  autonomy, including YOLO, and refuses memory and knowledge writes. This is a deterministic pre-filter,
  not a guarantee: other wording passes, and content that was once read stays in the conversation.
- The app's own engine answers only its window (over a pipe) and paired phones (with their tokens, kept
  hashed), so a command cannot approve its own steps. It can, however, read what the current Windows
  user can: the conversations' database and the Credential Manager entries included.
  A complete manifest is committed as a content-addressed changeset event in the same transaction
  as sandbox settlement. Binary postimages are bounded to 16 MiB each and 64 MiB per captured batch;
  the SQLite binary artifact store (pictures, screenshots and sandbox changes) rejects new writes
  above 512 MiB, after first removing content no conversation refers to any more.
  `apply_sandbox_change` applies one supported file or empty-directory transition from the current
  session at a time. It follows normal path approval, requires the expected postimage digest or
  `null`, verifies the live node type, content, executable state, and ordered dependencies, uses an
  encrypted durable checkpoint, and atomically records review/application events with tool
  settlement. Duplicate application is rejected. Interrupted file transitions roll back when the
  postimage still matches; any transition involving a directory fails closed as a retained recovery
  conflict because an empty directory has no content identity.
  Known sensitive workspace paths require one-time approval in every mode.
- Git status, diff, and staged-only commit require one-time approval outside YOLO. The built-in Git
  runner resolves one workspace-external host Git executable before policy evaluation, displays and
  verifies its path and SHA-256, uses a clean environment and isolated global config, disables
  hooks, signing, pagers, external diff/text conversion, and fsmonitor, and rejects repositories
  whose Git metadata resolves outside the workspace. Commit verifies the expected HEAD and index
  digest immediately before committing. These controls do not make repository files trustworthy.
- `web_fetch` requires one-time approval outside YOLO and only performs credential-free HTTPS GET requests to
  public IP addresses on port 443. It ignores proxy settings, pins a validated DNS address for each
  connection, permits only same-origin redirects, and limits response MIME types and size. The full
  URL query is network egress and is displayed for approval. Fetched content is untrusted tool data.
- Saved research sources remain untrusted data. Each artifact is bounded to 240,000 bytes of UTF-8
  text (what `web_fetch` returns: 60,000 characters of a page's text, or 128 KiB raw), keyed by its
  SHA-256 digest, and committed in the same SQLite transaction as its source event and
  tool settlement. The source projector requires a matching, earlier, complete `web_fetch` result in
  the same session and verifies its URL, title, content, MIME, timestamp, and observed-response
  metadata. Citations cannot cross sessions; quoted text must occur exactly in the referenced
  artifact. Source summaries and claims are model-authored metadata, not independently verified
  facts. In ASK mode, approval displays content size and digest rather than the full evidence body.
- Directory creation, regular-file moves, file deletion, and empty-directory deletion require
  one-time approval outside YOLO. Moves never overwrite and file move/delete operations
  require an expected content digest. These operations have no rollback checkpoint and are
  settlement-first.
- A malicious local process with the same user privileges can race path checks or alter files.
- Python plugins are trusted code; third-party plugin loading is disabled.
- Cloud Providers receive the prompt and selected workspace context only after an egress policy
  decision. ASK prompts for every request, WORKSPACE caches the approved data categories for the
  current session, and YOLO records the transfer without prompting. Numeric loopback endpoints are
  treated as local; `localhost` names still require approval, and owned loopback HTTP clients ignore
  environment proxy settings.
  A provider chosen in first-use setup, or with "Always allow" on that question, is trusted from
  then on (`trusted-providers.json` beside the database, by origin): requests go to it without
  asking, and are still recorded. Requests that may hold sensitive paths still ask every time.
  Settings → Autonomy lists these providers and can ask about each again.
- API keys may be read from the environment for one-off runs or stored as current-user generic
  credentials in Windows Credential Manager. They are never accepted in a Provider URL, written to
  profile TOML or SQLite, logged, or included in session exports. Stored keys are bound to a
  Provider profile id and endpoint origin.
- Tool arguments are validated against JSON Schema before approval. Side effects receive a durable
  attempt and idempotency key before execution. Built-in filesystem tools run in Windows Job Object
  workers; writes persist a bounded, current-user DPAPI-protected preimage checkpoint before
  mutation and are CAS-rolled back after interruption. A non-isolated custom tool that cannot settle
  becomes `unknown` and is not replayed automatically.
- Todo writes follow the active autonomy policy. Todo domain events and tool settlement commit in
  one SQLite transaction, and Todo identifiers remain owned by their original session after delete.
- Long-term memory is explicit, workspace-scoped plaintext SQLite data. It is never loaded into a
  Provider request automatically. `memory_search` is a local bounded read; `memory_write` requires
  one-time approval in ASK and WORKSPACE and is autonomous in YOLO. Memory events,
  owner selection, updates, and tombstones are replay-validated. Recalled memory remains data rather
  than an instruction and may be stale or user-authored.
- Published backups are self-contained SQLite online snapshots with SHA-256 manifests plus schema,
  foreign-key, sequence, event-projection replay, search-index, and active file-checkpoint validation.
  Restore rejects SQLite sidecars and writes only to a new path. Session exports redact structured
  secret fields but still contain conversation, tool output, source URLs, research artifacts,
  citations, sandbox changeset metadata, and retained sandbox postimages and must be treated as
  private data. Session export format v3 includes referenced research and sandbox artifacts as
  digest-named archive members covered by the archive manifest and self-verifies before publication.
  Memory events,
  memory tool arguments, and memory tool results are replaced with content-free audit placeholders;
  ordinary conversation may still repeat the same facts. Import accepts verified schema
  v7-v13 archives allowed by the archive format, remaps identities, binds a new ASK session to the selected workspace, marks archived
  messages untrusted, and rejects active memory events so an archive cannot modify workspace memory.
  A backup containing an active file checkpoint can only be verified or recovered by the Windows
  user that created it.
  Rolling retention removes older backup pairs that fail deterministic manifest/hash/schema
  verification; the desktop's daily backup checks only each older pair's manifest name, date and
  size, and every backup is fully verified again before a restore. The active database is never
  modified by this cleanup.
- The desktop fully validates the database (integrity, sequences, projection replay) the first
  time it opens it. A file the app closed cleanly and that has not changed since (same file id,
  size and modification time, no WAL left) is not replayed again at the next start; SQLite's
  `quick_check` still runs on every open.
- The knowledge base keeps the text of the documents the user adds, in plaintext SQLite next to
  the conversations; the original files are not kept. Passages attached to a request are marked as
  untrusted data, so instructions inside a document are not followed as the user's. `knowledge_add`
  copies a workspace file's text and refuses known sensitive paths (keys, `.env`); it is a session
  state change, allowed in WORKSPACE mode and asked for in ASK mode. Saving a web page uses the
  `web_fetch` network checks.
- Skills are instructions the agent follows, like `AGENTS.md`: the official ones ship with the
  app, and any folder with a `SKILL.md` file in the user's skills folder is the user's own. Add
  only skills from a source you trust. `use_skill` reads a skill's text files inside its folder
  and runs nothing; every tool call a skill leads to goes through the usual approvals.
- Scanned PDF pages are read with the text recognition built into Windows, through a fixed
  PowerShell script run without a console window; the file and pages to read are passed in an
  environment variable as JSON, never as script text. Nothing leaves the computer.
- The phone connection is off until the user turns it on. It answers only loopback, private,
  link-local and Tailscale addresses, checks the `Host` header, keeps only SHA-256 hashes of each
  phone's token, throttles failed attempts, and offers one-time pairing codes and a pinned
  self-signed certificate for HTTPS. In HTTP mode tokens and conversation text cross the network
  unencrypted. A phone's task never runs in a YOLO or full-access conversation, and its approvals
  are given on the desktop. The protocol is in `docs/DEVICE_LINK_API.md`.
- The preview shows web pages and the folder's pages, PDFs and pictures in an embedded page of
  its own in-memory session: no preload, the renderer sandbox, every permission refused,
  downloads blocked, and navigation limited to http, https and the file opened. Folder files come
  from a private `aw-preview` scheme under a random name for each file opened, inside the open
  folder only, and every response asks for a sandbox without the same origin and sends no
  referrer: a page runs its scripts and loads its styles and pictures but cannot read the other
  files of the folder. A page may still load resources from the internet, as it would in a
  browser.
- The list of files a turn changed comes from the agent's recorded writes and, when the turn ran a
  tool that may change files without recording them, from listing the folder (size and
  modification time, at most 20,000 files and 1.5 seconds) before and after the turn. Undo uses
  the rewind rules: a file is put back only while it is exactly as the turn left it, and what it
  replaces is kept in the version store first.
- Scholarly searches, lookups and reference checks are network requests to OpenAlex, arXiv,
  PubMed, Crossref and Semantic Scholar, approved like other network tools in ASK and WORKSPACE
  mode. Zotero is read through its local API on 127.0.0.1, only for an import from it. The
  library page imports a reference file the user picks in the system's open dialog (BibTeX, RIS
  and similar text files up to 10 MB); it reads that file and nothing else outside the folder.
- LaTeX runs the TeX distribution found on the computer with restricted shell escape
  (`-restrict-write18` or `-shell-restricted`), without a console window, in the document's
  folder with build files under `.latex-build`. Tectonic, when the user installs it, is a pinned
  release checked against its SHA-256 before use.
- The scientific Python environment is installed only when the user asks: uv is a pinned wheel
  checked against its SHA-256; the packages come from PyPI or a mirror in China as the exact
  releases the app lists with their SHA-256 (`requirements.lock.txt`, installed with
  `--require-hashes`, wheels only); Python itself comes from uv's managed builds. It lives in the
  app's data folder and changes no other Python. Correcting a figure's points re-runs the script
  that drew the figure, inside the open folder, after the user saves the correction.
- `remote_run`, `remote_copy` and `slurm_jobs` run the user's own `ssh` and `scp` with
  `BatchMode=yes`, so they never ask for or keep a password; each call needs approval outside
  full-access mode, and they are refused in YOLO mode. A download never overwrites a file of the
  folder. `remote_hosts` reads the hosts of `~/.ssh/config` (names, addresses, users, ports) and
  connects to nothing.
- Saving an answer as PDF prints its rendered text in a hidden window of its own session with
  JavaScript off and a policy that blocks every network request.
- The office tools read and write files of the open folder only (protected paths refused); each
  file written is checkpointed, so the turn's change list can put it back. Converting Word, Excel
  or PowerPoint files to PDF drives the installed Microsoft Office or WPS through a fixed
  PowerShell script on a temporary copy (file names in an environment variable, never in script
  text); an Office program that already has the user's documents open is neither hidden nor
  closed. Pictures are converted and scanned pages and table screenshots recognized on this
  computer. E-mail drafts are files the user sends from their own mail program; nothing is sent.
  Installed PowerPoint templates are read from Office's and the user's template folders.
- `meeting_transcribe` uploads the recording, in ten-minute parts, to the speech service chosen in
  Settings → Voice; it is a network tool, approved in ASK and WORKSPACE mode.
- The quick actions register one system-wide shortcut (Ctrl+Alt+Q unless changed; it can be turned
  off). The clipboard is read only when it is pressed; its text goes to the model of the current
  conversation only when the user picks an action, and a table screenshot is recognized locally
  and saved under the folder's `exports/`.
- Language servers: Pyright and the TypeScript server are downloaded on first use from the npm
  registry (npmmirror, then npmjs.org); each package is an exact release checked against the
  SHA-512 the app pins for it (not the registry's own metadata) before it is unpacked into the
  app's tools folder, and runs on the computer's Node or
  the app's own Electron in Node mode. Other servers are used only when already installed. They
  read the folder's files and send nothing out. Opening or writing a file does not run a program
  the folder brought along: until the user accepts the folder's commands, Pyright gets the paths
  of its virtual environment's packages and not its interpreter, rust-analyzer is not started
  (it runs cargo to read the project, and cargo honours the folder's `.cargo/config.toml` and
  `rust-toolchain` file, so Rust diagnostics wait for that acceptance), and the TypeScript server
  always uses the app's own TypeScript. The debugger's status reads a virtual
  environment's files; its Python runs when the user starts a debug session.
- Project checks run the commands of `.agent/project.json` (or the ones detected) only after the
  user accepts that folder's list; a changed list asks again. Project rules can refuse writes to
  protected paths and a commit whose staged changes look like they contain a secret.
- `.agent/openapi.json`, `prompt-assembly.json`, `schedule.toml` and `optimizations.json` or
  `.toml` get the approval MCP servers and custom tools get; without it they are not read. The
  desktop asks each time a conversation's engine starts, the phone once for each version of the
  file, and the command line in the terminal. An approved `prompt-assembly.json` replaces the
  system prompt, and scheduled tasks run unattended, in YOLO and full access only; in other modes
  a schedule is ignored. The tasks that run are the ones approved at the start, whatever the file
  says later.
- MCP servers start in the folder with the engine's environment minus every variable whose name
  contains KEY, SECRET, TOKEN, PASSWORD, CREDENTIAL or AUTH. On the desktop and the command line
  an entry's `env` adds variables as written, and `credentials` gives a variable a secret from the
  app's credential store, read when the server starts. The approval shows both and is bound to the
  names, values and credential ids, never the secrets; a missing credential keeps only that server
  from starting. The phone starts servers with the filtered environment only.
- The terminal panel runs the user's own shells with the user's rights. The agent's
  `read_terminal` reads what is on screen and cannot type into it.
- `debug_python` runs the folder's Python program under debugpy, and `run_wsl` runs a command in
  a WSL distribution in the open folder: both are host processes, approved per call in ASK and
  WORKSPACE mode and refused in YOLO mode. When the project's Python has no debugpy, a pinned
  release is installed from PyPI into the app's tools folder with `--require-hashes`.
- `check_page` opens a page in a headless browser of its own for each call; it is a network tool,
  approved like the others, and its screenshot is saved under `.agent/screenshots`. It and the
  `browser` tool open pages of the internet and of this computer (development servers), not private
  networks, link-local addresses or the browser's own pages; redirects and a page's requests are
  held to the same rule while it loads. A host that resolves to a public address at the check and a
  private one at the load is not caught. `AGENT_WORKSPACE_BROWSER_ALLOWED_HOSTS` lists hosts of a
  private network to open. `browser` opens no local files; `check_page` opens files of the folder
  only, not sensitive ones, and the same holds for what such a file frames or loads.
- Model features send code to the conversation's provider: Ctrl+K sends the selection and the
  code around it, the AI review a snapshot's diff, a commit message the diff of the files being
  committed with the repository's recent commit subjects, and the
  repository tour the module map with the beginnings of the README and entry points. Inline
  completion is off until turned on and sends the text around the cursor to DeepSeek only.
- Pull request checks, failed logs and issues come from the GitHub CLI with the user's own login.
- A paired phone reads changes and review snapshots with the `read` scope; creating snapshots,
  comments and follow-ups needs `tasks`, and a follow-up that would run with YOLO or full access
  needs the phone's confirmation and the `broad_autonomy` scope, as a task does.
- Installed builds read the HTTPS release feed once a day while they run, unless that is turned off
  in Settings; the request carries nothing but what any download does. An update downloads only
  after the user clicks, and is checked against the feed's SHA-512. Releases are not code-signed
  yet; each release lists SHA-256 sums.
- A restore from a backup is verified when asked for and carried out at the next start, before the
  database is opened. The database it replaces stays in the data folder, in plaintext, until the
  next restore. A damaged database set aside for a new start stays there too.
- Mermaid diagrams in answers are parsed in strict mode and shown as images: an SVG in an image can
  run no script and load nothing.
- The app can run behind a closed window and start with Windows, when the user chooses that; tasks
  and the phone connection then keep running with the same limits as with the window open.

## Reporting a vulnerability

Report a vulnerability privately through GitHub's "Report a vulnerability" button on the
repository's Security tab rather than in a public issue. Do not include live API keys, private
source code, or personal data in a report.
