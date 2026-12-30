# skydive-desktop

> **对你的 AI 编程客户端说一句话，它替你操控电脑** —— 剧本优先、模型跟随的桌面 Agent，装在 ZCode / WorkBuddy / Claude 兼容客户端里。你给目标，它看屏幕、操作、验证——并且**越用越快**。

![cover](media/cover.png)

🎬 [35 秒基准实测演示视频（中文旁白）](media/demo-benchmark.mp4)

---

## 十分钟问题

纯模型的电脑操控 Agent 每个任务都从零重新认识你的桌面：截图 → 视觉模型 → 挪鼠标 → 再截图……我们在真实 Windows 11 机器上实测了一个最简单的目标——"把音量调到 30%"：

| 路径 | 机器耗时 | 结果 |
|---|---|---|
| 冷启动模型探索（真实首跑，含重试+装依赖） | **约 10 分钟** | 最终成功 |
| PowerShell COM 直调（一条"标准"路线） | 3.9 秒/次 | 本机**恒失败**（E_NOINTERFACE） |
| **skydive 热剧本**（缓存脚本+回读验证） | **0.6 秒** | ✅ 23%→30% 验证通过 |

复现材料：[examples/benchmark/old-path.ps1](examples/benchmark/old-path.ps1) · [examples/playbooks/set-volume.py](examples/playbooks/set-volume.py) · [完整日志](examples/benchmark/benchmark-log.txt)

**结论：桌面 Agent 的慢，根因在架构，而不只是模型。** skydive 用剧本缓存、感知分级、进程内动作环来打这一点——每步不等一个聊天回合。

## 到底哪里不一样

**1. 剧本优先、模型兜底——越用越快。**
已知目标（音量/亮度/Wi-Fi/常用 App）走*已验证脚本*：毫秒级、零 token、回读验证。未知目标落到模型环。`teach` 把你的示范录一遍（UIA 事件+截图，OpenCUA recorder 风格）就生成新剧本。纯模型 Agent 永远那么慢，skydive 越用越快。

**2. 模型跟随：零额外 API key。**
daemon 直接读**你在客户端里已经配好的模型池**（`~/.zcode/v2/provider_config.json`：供应商列表+每模型能力标记），构建视觉能力探测链，选出真正收图的第一个模型。我们机器上自动选中 `agnes-3.0-flash`（视觉探测 621ms 通过）。你在客户端里换模型，skydive 下次运行就跟着换。不锁供应商，用户不用再办 key。

**3. 延迟优先内环。**
`task_start` 异步：daemon 在进程内跑 感知→规划/定位→操作→验证，每步不等聊天回合。感知分级计价：UIA 树（≈0ms）→ 目标窗截图（≈300ms）→ 全屏视觉模型（0.5~2s）。定位用小快模型，卡死才升级大模型。

**4. 以插件形态交付，不是又一个 App。**
装进你已经在用的客户端（skills + MCP server）。同一内核两份清单：ZCode（`.zcode-plugin`）与 Claude 兼容客户端（`.claude-plugin`）。

**5. 安全闸默认开启。**
不可逆动作（删除/发送/支付/覆盖/关机）先暂停，复述对象与范围，等你点头。全局急停热键。UIA 事件+截图全程审计录制，可回放。

## 现状（诚实版）

**v0.5。** 今天就能用的：技能纪律闭环（本机日常桌面自动化实战验证）、模型跟随 adapter（上文实测）、daemon MCP 协议与 9 个工具契约、剧本模式+基准。**进行中（v1）：** `task_start` 背后的自主内环——操作工具目前是带稳定契约的 stub（见 `mcp-server/server.mjs`）。我们选择早开源、公开迭代。

## 快速开始（ZCode）

```bash
# 1. 装技能
cp -r skills/skydive ~/.zcode/skills/

# 2. 看 daemon 会跟随哪个模型（不打印任何密钥）
node mcp-server/model-adapter.mjs --probe

# 3. 试试 daemon 协议
node mcp-server/server.mjs   # MCP stdio; 调 tools/model_probe
```

然后在客户端里直接说：**"把音量调到 30"** ——已知目标走剧本，其余进模型环。语音：按 <kbd>Win</kbd>+<kbd>H</kbd>（Windows 自带听写）说出目标即可。

## 同场竞技（致意）

[browser-use](https://github.com/browser-use/browser-use)（仅浏览器）· [UI-TARS-desktop](https://github.com/bytedance/ui-tars-desktop) · [Agent S](https://github.com/simular-ai/agent-s) · [OpenCUA](https://github.com/xlang-ai/OpenCUA)（自带模型的全栈 Agent）· [Microsoft UFO²](https://github.com/microsoft/UFO)（UIA 优先的 Windows 研究）· [OpenAdapt](https://github.com/OpenAdaptAI/OpenAdapt)（录制回放）。skydive 站在空档处：**装进现有客户端的插件形态、剧本优先的延迟账、从客户端自身模型池跟随选型、中文桌面场景深耕（微信/WPS/钉钉剧本）**。

纪律来源致谢：[agent-desktop](https://github.com/vercel-labs/agent-desktop)（element_token 生命周期、通道级焦点契约）——只借鉴不安装。

## 路线图

[docs/ROADMAP.md](docs/ROADMAP.md) —— v1：自主内环、teach→剧本、全局急停热键、审计回放；v2：流式语音会话、本地 vLLM 定位（UI-TARS / OpenCUA，隐私模式）、WorkBuddy 市场上架。

## 许可证

[MIT](LICENSE)
