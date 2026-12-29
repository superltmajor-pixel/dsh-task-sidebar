# Task Sidebar

[![npm](https://img.shields.io/npm/v/dsh-task-sidebar?color=2b7fff&label=npm)](https://www.npmjs.com/package/dsh-task-sidebar)

[简体中文](./README.md) | English

See pending requests, inputs, skills, connectors and delivered files in the native Session panel. Click a file to preview it in the right sidebar.

## Why

The longer a session runs, the easier it is to lose track of **what you fed it**, **what it used**, and **what it produced**. Those live scattered across the transcript: scrolling up takes a while, and even then you usually need one more click to see the content.

This panel collects the three into a short per-session list, and hands "show me the content" over to the right sidebar. The panel tells you what exists; the sidebar shows it.

It deliberately does not keep a second progress list. The session's own task card already covers execution; duplicating it only creates another copy of the truth to maintain.

## What is inside

- **Inputs** — the last 120 attachments you sent in this session and the last 120 `@`-referenced paths, most recently used first. Click an image row to expand a thumbnail, click the thumbnail to open the original in the right sidebar; click a referenced path to open a supported file in the same sidebar. `@` references support multiple paths joined by Chinese punctuation, common names with parentheses, brackets or commas, and extensionless files such as `.gitignore` and `Dockerfile`. Uploaded non-image attachments show their name and size. The list is rebuilt from the session record, so it survives turns and restarts. When there are more than 20 attachments or 30 references, 「展开其余」 shows the rest.
- **Skills and connectors** — the skills and connectors (MCP servers) this session actually used, most recently used first. Manual `/skill-name` invocations also count as used skills. Rows show only the name, without star or plug icons. Expand a skill for its description, or use 「查看技能文档」 to open its Markdown source in the right sidebar; it can be reopened from a docked panel. Expand a connector for the tools it called in this session. 「管理」 shows the live status and tool count of globally managed connectors: ones managed by settings can connect or disconnect, plugin-registered ones can reconnect. These actions affect every session; statically configured connectors, and ones scoped to a single agent, are not listed. When there are more than 20 skills or 12 connectors, 「展开其余」 shows the rest; connector tools follow the same control after 16.
- **Waiting for you** — approvals, questions and plan reviews currently pending. Locatable questions open directly; anything else is handled in the composer at the bottom of the chat.
- **Outputs** — the last 240 files this session explicitly delivered; delivering the same path again moves it to the front. Click a file to preview it in the right sidebar, including in finished or archived sessions. When a file cannot be opened, the reason is shown under the row and the path can be copied. A forked session starts counting from its own first delivery. When there are more than 20 files, 「展开其余」 shows the rest.

The native panel hides empty sections and lets you collapse or reorder them. Opening a preview dismisses the overlay and leaves a docked panel in place.

## Install

Supports DSH `^0.4.0-rc.1`, including **0.4.0-rc.2**. For DSH 0.3.0-rc.5, install `dsh-task-sidebar@0.11.2`. File locations include the execution host (`hostId`).

Install `dsh-task-sidebar` from the plugin manager, or from the command line:

```sh
dsh plugin --profile desktop add dsh-task-sidebar
```

Use `desktop` for the desktop app and `web` for a standalone web profile. If you previously enabled a local development build, disable it first so two panels are not registered at once.

## Usage

Open the Session panel from the conversation header. When the native panel is unavailable, use the standalone checklist icon and click outside or press Esc to close it.

## Known limitations

- The native panel shows connector management once the session uses a skill or connector.
- Non-image files uploaded as **attachments** in the web version have no local path, so they show name and size without an open action. In the desktop app such files usually land in the reference group instead, where they open normally.
- Right-sidebar previews depend on the host claiming the file address: when a file is outside the session folder, has been moved, or the session changed, the panel states the reason instead of failing silently.
- Connector management covers globally managed connectors only, not statically configured or single-agent ones.
- In a remote session, local skill documents returned by the skill catalog still open from their local paths, while ordinary remote files use the current execution host. This has not yet been tested against a real remote host.

## Compatibility and self-checks

In the source directory, `npm test` validates package metadata and loader IDs, replays user messages through the input projection and renders the panel rows (including parenthesized paths, extensionless files and manual `/skill` counting), exercises the file row's failure, copy and manual-fallback branches, and checks session-panel sections and docked skill lookup. Real interaction between the panel and the right sidebar still has to be confirmed on the desktop; remote-host scenarios have not yet been tested.

## License

Starting with 0.11.3, this package is licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE). In addition to the MIT-style terms, it excludes Anthropic, PBC, its affiliates and Claude products/services from using the Work; commercial use by non-excluded parties is allowed. It is source-available and not an OSI-approved open-source license. Versions already released under MIT remain MIT.

[![](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness)
