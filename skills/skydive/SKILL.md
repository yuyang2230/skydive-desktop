---
name: skydive
description: Skydive 式一句话操控电脑（对标 OpenAI Skydive 2026-12）：给目标不逐条指令，首拍建场景图、动作前不重拍（帧复用提速）、一回合连续动作链、关键步钉窗复验、随时可打断；危险动作过确认闸，默认后台不抢键鼠；已知目标走缓存剧本毫秒级直达。接到"帮我点/填/发/关…"类桌面目标式任务时启用；有 skydive-daemon MCP 时优先 task_start 走内环，否则按本技能用 cua-driver 手动闭环；路由与重试细则引用 desktop-act-loop。
---

# skydive — 一句话操控电脑

> 对标 OpenAI Skydive 五支柱：目标式输入、感知与行动解耦、动作链批处理、闭环验证、随时打断。产品架构见插件仓 `02-插件设计-skydive.md`。

## 0. 输入与语音

- 目标式指令（"把这个表关了""把音量调到 30"），自主拆步，琐事不打断。
- 语音 = Win+H（系统听写）或 daemon 流式 ASR；说话即打断。

## 1. 通道决策（先剧本，再内环，再手动闭环）

1. **已知目标 → playbook_run**（缓存剧本，毫秒级）：音量/亮度/网络/常用 App 等系统属性类直接跑剧本，如 `Desktop\zcode\脚本\set-volume.py 30`，单回合单调用+回读验证。禁止从零探索。
2. **skydive-daemon MCP 在线 → task_start**：目标交给 daemon 内环，ZCode 只轮询 task_status / 转发确认请求。
3. **手动闭环（当前默认路径）**：按 §2-§5 用 cua-driver 自主跑完。

## 2. 首拍建图（感知一次，全局复用）

- `get_desktop_state` 或目标窗 `get_window_state` 一次取全（UIA 树 + element_token + 截图）。
- 场景图三要素：目标窗口句柄/pid、关键元素 token/坐标、当前前台 App。

## 3. 动作前不重拍 + 一回合动作链

- **用场景图直接行动，禁止"点之前再抓一次"**；UI 变化只在验证步确认，stale 才重拍。
- 步骤在一个回合内连续投递（click → type_text/set_value → press_key → …），中间不停顿不插叙。
- 通道优先级：**API/脚本 > 元素通道（token/set_value）> invoke_menu > 像素点击（最后手段，动作后必复验前台）**。

## 4. 闭环验证

- 关键动作后 `verify_state` / zoom 钉窗复验——"返回成功 ≠ 真的成功"。
- 全部达成后一句话汇报终态（含副作用残留）。

## 5. 安全闸（压过一切速度目标）

- **不可逆动作先复述等确认**：删除、发送、支付、覆盖保存、关窗丢数据、关机重启、批量操作。
- 默认 background；foreground 单次升级须授权；浏览器面走 chrome-devtools / browser-use，不与用户争鼠标。
- 危险组合键（Win+E/R/S/Q/D/L/M、Win+Tab、Alt+Tab、Win+数字）禁投；alt+f4 仅明确指令时投。
- computer-use 仅主代理；子代理一律 cua-driver + 浏览器面。

## 6. 路由与降级

一律按 desktop-act-loop §0/§2/§3/§6：原生应用先 cua-driver 元素闭环；页面内走浏览器面；Chromium/Electron 双路失效才 computer-use（仅主代理）。

## 7. 打断与停止

- 用户插话 / Ctrl+Alt+Q = 立即暂停动作链或 task_cancel。
- 同一步验证失败 2 轮 = 停止重试，换通道或报告卡点；禁止无限循环。
