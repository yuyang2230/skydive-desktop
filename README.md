# skydive-desktop

> **One-sentence computer control for your AI coding client** — a *playbook-first*, *model-following* desktop agent that lives inside ZCode / WorkBuddy / Claude-Code-compatible clients. Say the goal; it watches the screen, acts, verifies — and **gets faster every time you use it**.

![cover](media/cover.png)

🎬 [Watch the 35-second benchmark demo (Chinese narration)](media/demo-benchmark.mp4)

[中文说明](README_CN.md)

---

## The 10-minute problem

Pure-model computer-use agents re-discover your desktop from scratch on every task: screenshot → VLM → move mouse → screenshot → … We measured a trivial goal — *"set the master volume to 30%"* — through a real agent loop on a real Windows 11 box:

| Path | Machine time | Result |
|---|---|---|
| Cold model exploration (real first run, incl. retries + dependency install) | **~10 min** wall clock | eventually succeeded |
| PowerShell COM interop (a "standard" route) | 3.9 s per attempt | **always fails** on this box (E_NOINTERFACE) |
| **skydive hot playbook** (cached script + read-back verification) | **0.6 s** | ✅ verified 23% → 30% |

Reproduce it yourself: [examples/benchmark/old-path.ps1](examples/benchmark/old-path.ps1) · [examples/playbooks/set-volume.py](examples/playbooks/set-volume.py) · [full log](examples/benchmark/benchmark-log.txt)

**The lesson: the speed gap of desktop agents is an architecture problem, not (only) a model problem.** skydive attacks it with a playbook cache, tiered perception, and an in-process action loop — no chat round-trip per step.

## What's actually different

**1. Playbook-first, model-fallback — the agent gets faster with use.**
Known goals (volume / brightness / Wi-Fi / apps / …) execute as *verified scripts*: milliseconds, zero tokens, read-back verified. Unknown goals fall through to the model loop. `teach` records your demonstration once (UIA events + screenshots, OpenCUA-recorder style) and drafts a new playbook. Pure-model agents never get faster; skydive does.

**2. Model-following: zero extra API keys.**
The daemon reads the model pool **you already configured in your agent client** (`~/.zcode/v2/provider_config.json` — provider list, per-model capabilities), builds a vision-capability probe chain, and picks the first model that *actually* accepts images. On our box it auto-selected `agnes-3.0-flash` (vision probe passed in 621 ms). Switch models in your client — skydive follows next run. No vendor lock-in, no onboarding key ceremony for your users. Keys stay in memory and are never logged or returned.

```
$ node mcp-server/model-adapter.mjs --probe
enabled openai-compatible providers: agnes, 商汤, aigate, 魔搭
vision candidate chain: ...
grounding = {"provider":"agnes/agnes-3.0-flash","probeMs":621}
planning  = {"provider":"agnes","model":"agnes-3.0-flash"}
```

**3. Latency-first inner loop.**
`task_start` is async: the daemon runs PERCEIVE → PLAN/GROUND → ACT → VERIFY in-process, without a chat round-trip per step. Perception is tiered by cost: UIA tree (≈0 ms) → target-window screenshot (≈300 ms) → full-frame VLM (0.5–2 s). Grounding uses a small fast model; only stuck steps escalate to the big model.

**4. Ships as a plugin, not another app.**
Installs into clients you already use (skills + MCP server). Same core packages for ZCode (`.zcode-plugin`) and Claude-compatible clients (`.claude-plugin`).

**5. Safety gates on by default.**
Irreversible actions (delete / send / pay / overwrite / shutdown) pause and ask back with the exact target spelled out. Global stop hotkey. Full UIA + screenshot audit recording, replayable.

## Status — honest

**v0.5.** Working today: the skill discipline loop (battle-tested on daily desktop automation), the model-following adapter (tested above), the daemon MCP protocol with 9 tool contracts, the playbook pattern + benchmark. **In progress (v1):** the autonomous inner loop behind `task_start` — the action tools are currently wired stubs with stable contracts (see `mcp-server/server.mjs`). We publish early and in the open.

## Quick start (ZCode)

```bash
# 1. Install the skill
cp -r skills/skydive ~/.zcode/skills/

# 2. Check which model the daemon will follow (no keys printed)
node mcp-server/model-adapter.mjs --probe

# 3. Try the daemon protocol
node mcp-server/server.mjs   # MCP stdio; call tools/model_probe
```

Then just say it in your client: *“把音量调到 30”* / "set volume to 30" — known goals run the playbook, the rest goes through the model loop. Voice: press <kbd>Win</kbd>+<kbd>H</kbd> (Windows on-device dictation) and speak the goal.

## Positioning (respectfully, in the same arena)

[browser-use](https://github.com/browser-use/browser-use) (browser-only) · [UI-TARS-desktop](https://github.com/bytedance/ui-tars-desktop) · [Agent S](https://github.com/simular-ai/agent-s) · [OpenCUA](https://github.com/xlang-ai/OpenCUA) (full agent stacks with their own models) · [Microsoft UFO²](https://github.com/microsoft/UFO) (UIA-first Windows research) · [OpenAdapt](https://github.com/OpenAdaptAI/OpenAdapt) (record-replay). skydive sits in the gap: **plugin form factor inside existing agent clients, playbook-first latency accounting, model-following from the client's own pool, Chinese-desktop focus (WeChat / WPS / 钉钉 playbooks)**.

See also our discipline source: [desktop-act-loop](https://github.com/vercel-labs/agent-desktop) (element-token lifecycle, channel-level focus contracts) — borrowed, not installed.

## Roadmap

[docs/ROADMAP.md](docs/ROADMAP.md) — v1: autonomous inner loop, teach→playbook, global stop hotkey, audit replay. v2: streaming voice session, local vLLM grounding (UI-TARS / OpenCUA, privacy mode), WorkBuddy marketplace listing.

## License

[MIT](LICENSE)
