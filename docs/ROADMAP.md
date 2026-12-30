# Roadmap

## v0.5 — shipped (2026-12)

- [x] `skills/skydive` — the one-sentence control discipline: goal in, scene map once, act without re-capture, one-turn action chains, pinned verification, interrupt-safe
- [x] `mcp-server/model-adapter.mjs` — model-following: discovers the client's enabled provider pool from `provider_config.json`, vision probe chain, auto-fallback, keys never logged (tested: `agnes-3.0-flash`, 621 ms probe)
- [x] `mcp-server/server.mjs` — daemon MCP stdio protocol, 9 tool contracts (`task_start/status/cancel`, `observe`, `verify`, `playbook_run`, `teach_start/stop`, `model_probe`)
- [x] Playbook pattern + reproducible latency benchmark (10 min → 0.6 s)
- [x] Dual packaging: `.zcode-plugin` + `.claude-plugin`

## v1 — inner loop (next)

- [ ] Autonomous loop inside the daemon: PERCEIVE → PLAN/GROUND → ACT → VERIFY (small fast model grounds, big model only on stuck steps)
- [ ] Actuators: cua-driver element channel first, script channel for playbooks, pixel as last resort
- [ ] `teach` → playbook drafting (UIA event + screenshot recording, OpenCUA-recorder-compatible format)
- [ ] Global stop hotkey (Ctrl+Alt+Q) + speech-barge-in
- [ ] Audit recording + replay viewer
- [ ] Irreversible-action confirmation gate wired into `task_start` safety profiles
- [ ] Model adapter: anthropic-messages protocol, coding-plan OAuth accounts, local vLLM profile (UI-TARS-1.5-7B / OpenCUA-7B) as explicit privacy mode
- [ ] 20-task Chinese-desktop benchmark (WeChat / Excel / Explorer / browser / system settings) published with results

## v2

- [ ] Streaming voice session (push-to-talk daemon + streaming ASR, speech-barge-in VAD)
- [ ] VM / low-privilege session isolation profile (enterprise)
- [ ] WorkBuddy marketplace listing + license/metering
- [ ] Playbook marketplace: community-contributed Chinese-desktop playbooks
