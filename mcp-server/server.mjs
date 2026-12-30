#!/usr/bin/env node
// skydive-daemon — MCP stdio server SKELETON (v0.5.0)
// 架构与工具契约见设计文档 02-插件设计-skydive.md §3.1。
// v0.5 现状：协议可跑（initialize/tools/list/tools/call），工具为结构化 stub；
// v1 目标：在 daemon 内实现感知-行动内环（PERCEIVE→PLAN/GROUND→ACT→VERIFY），
//          ZCode 只发 task_start，不再逐行动用聊天回合。
import { createInterface } from 'node:readline';
import { resolveGrounding, resolvePlanning, describe } from './model-adapter.mjs';

const TOOLS = [
  {
    name: 'task_start',
    description: 'Start an autonomous desktop task from a one-sentence goal. Returns task_id immediately; the daemon inner loop runs without chat round-trips. Irreversible actions pause and ask back (confirmation gate).',
    inputSchema: {
      type: 'object',
      properties: {
        goal: { type: 'string', description: '终态目标，一句话' },
        safety_profile: { type: 'string', enum: ['standard', 'strict', 'enterprise'], default: 'standard' },
        playbook: { type: 'string', description: '可选：已验证剧本名（毫秒级直达，不经模型）' }
      },
      required: ['goal']
    }
  },
  { name: 'task_status', description: 'Poll task state: current step, recent screen digest, progress.', inputSchema: { type: 'object', properties: { task_id: { type: 'string' } }, required: ['task_id'] } },
  { name: 'task_cancel', description: 'Cancel immediately. Also bound to global hotkey Ctrl+Alt+Q.', inputSchema: { type: 'object', properties: { task_id: { type: 'string' } }, required: ['task_id'] } },
  { name: 'observe', description: 'One-shot scene map: UIA tree + element tokens + window screenshot digest (perception L0/L1).', inputSchema: { type: 'object', properties: { scope: { type: 'string', enum: ['window', 'desktop'], default: 'window' } } } },
  { name: 'verify', description: 'Post-action verification pinned to the original window/element (return success != real success).', inputSchema: { type: 'object', properties: { target: { type: 'string' } }, required: ['target'] } },
  { name: 'playbook_run', description: 'Run a verified cached playbook (e.g. set-volume) — millisecond level, no model in the loop.', inputSchema: { type: 'object', properties: { name: { type: 'string' }, args: { type: 'object' } }, required: ['name'] } },
  { name: 'model_probe', description: "Resolve which models the daemon will use by auto-following the user's currently linked ZCode model pool (vision probe chain; refresh to re-probe). Returns grounding/planning provider+model, keys never exposed.", inputSchema: { type: 'object', properties: { refresh: { type: 'boolean' } } } },
  { name: 'teach_start', description: 'Record a user demonstration (UIA events + screenshots, OpenCUA-recorder style) to draft a reusable playbook.', inputSchema: { type: 'object', properties: {} } },
  { name: 'teach_stop', description: 'Stop recording and emit a playbook draft.', inputSchema: { type: 'object', properties: {} } }
];

const tasks = new Map(); // task_id -> state (v1: real inner loop lives here)

function result(t) { return { content: [{ type: 'text', text: JSON.stringify(t) }] }; }

const rl = createInterface({ input: process.stdin });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params } = msg;
  switch (method) {
    case 'initialize':
      send({ id, result: { protocolVersion: '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'skydive-daemon', version: '0.5.0' } } });
      break;
    case 'notifications/initialized':
      break;
    case 'tools/list':
      send({ id, result: { tools: TOOLS } });
      break;
    case 'tools/call': {
      const { name, arguments: a } = params || {};
      // SKELETON: v1 replaces these stubs with the real inner loop (see design doc §2-§3).
      // 模型层已实装：model-adapter.mjs 自动跟随 ZCode 当前链接的模型池（探测链选型）。
      (async () => {
        try {
          if (name === 'model_probe') {
            const g = await resolveGrounding(a?.refresh === true);
            const p = await resolvePlanning();
            send({ id, result: result(describe(g, p)) });
          } else if (name === 'task_start') {
            const g = await resolveGrounding();
            const tid = 'task-' + Date.now().toString(36);
            tasks.set(tid, { goal: a.goal, safety: a.safety_profile || 'standard', state: 'QUEUED' });
            send({
              id,
              result: result({
                task_id: tid,
                state: 'QUEUED',
                groundingModel: describe(g, { error: 'n/a' }).grounding,
                note: 'inner loop lands in v1; drive via skydive skill (cua-driver) meanwhile'
              })
            });
          } else if (name === 'task_status') {
            send({ id, result: result(tasks.get(a.task_id) || { error: 'unknown task_id' }) });
          } else if (name === 'task_cancel') {
            tasks.delete(a.task_id);
            send({ id, result: result({ cancelled: a.task_id }) });
          } else {
            send({ id, result: result({ todo: `${name} is a v1 stub — see 02-插件设计-skydive.md §3.1` }) });
          }
        } catch (e) {
          send({ id, result: result({ error: String((e && e.message) || e) }) });
        }
      })();
      break;
    }
    default:
      if (id !== undefined) send({ id, error: { code: -32601, message: 'method not found: ' + method } });
  }
});

function send(obj) { process.stdout.write(JSON.stringify(obj) + '\n'); }
