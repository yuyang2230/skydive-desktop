#!/usr/bin/env node
// model-adapter — skydive-daemon 的模型层（v0.5）
// 设计原则：不绑死供应商，自动"跟随 ZCode 当前链接的模型池"：
//   1. 读 ~/.zcode/v2/provider_config.json（用户在 ZCode 里配了什么就用什么，零额外配置）
//   2. grounding（看屏定位）优先选带视觉能力的模型：modelConfigRules 显式 supportsImage=true
//      或模型名视觉特征（vision/vlm/4.6v）；逐个 1 帧探测，首个通过者上岗
//   3. planning（文本规划）用第一个可用的 openai 兼容供应商
//   4. 用户换模型/换供应商后 daemon 下次解析自动跟随；SKYDIVE_BASE/SKYDIVE_KEY/SKYDIVE_MODEL 可强制覆盖
// 密钥只在本模块内存使用，任何输出/日志不打印。
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CFG_PATH = join(homedir(), '.zcode', 'v2', 'provider_config.json');
const VISION_NAME_RE = /(vision|vlm|4\.6v|-\d*v\b)/i;
const TINY_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

export function loadProviders() {
  const raw = JSON.parse(readFileSync(CFG_PATH, 'utf8'));
  const c = raw.config || {};
  const order = c.providerOrder || [];
  const rules = c.providerConfigRules?.providerRules || [];
  const byId = new Map(rules.map((r) => [r.providerId || r.providerName, r]));
  const modelRules = c.modelConfigRules?.providerModelRules || [];
  const out = [];
  for (const pid of order) {
    const r = byId.get(pid);
    if (!r || !r.config) continue;
    if (r.enabled === false) continue; // 用户显式停用的跳过
    const cfg = r.config;
    // v0.5 只直连"配置里有 api-key 的 openai 兼容"供应商；
    // coding-plan OAuth 档（无本地 key）与 anthropic-messages 协议留 v1。
    if (cfg.access?.type !== 'api-key' || !cfg.access?.apiKey) continue;
    if (cfg.api?.type !== 'openai-chat-completions' || !cfg.api?.baseUrl) continue;
    const models = cfg.modelOrder?.length ? cfg.modelOrder : cfg.personalModelIds || [];
    const visionFlagged = new Set(
      modelRules
        .filter(
          (m) =>
            m.providerId === pid &&
            m.config?.properties?.inputFormat?.supportsImage === true &&
            m.config?.enabled !== false
        )
        .map((m) => m.modelId)
    );
    out.push({
      id: pid,
      name: r.providerName || pid,
      base: cfg.api.baseUrl.replace(/\/$/, ''),
      key: cfg.access.apiKey,
      models,
      visionFlagged
    });
  }
  return out;
}

export function visionCandidates(providers = loadProviders()) {
  const cands = [];
  // 强制覆盖最优先（需要 SKYDIVE_BASE + SKYDIVE_KEY [+ SKYDIVE_MODEL]）
  if (process.env.SKYDIVE_BASE && process.env.SKYDIVE_KEY) {
    cands.push({
      name: 'env-override',
      base: process.env.SKYDIVE_BASE.replace(/\/$/, ''),
      key: process.env.SKYDIVE_KEY,
      model: process.env.SKYDIVE_MODEL || null
    });
  }
  for (const p of providers) {
    for (const m of p.models) {
      const flagged = p.visionFlagged.has(m);
      const byName = VISION_NAME_RE.test(m);
      if (flagged || byName) cands.push({ name: `${p.name}/${m}`, base: p.base, key: p.key, model: m, why: flagged ? 'supportsImage' : 'name' });
    }
  }
  // 兜底：所有启用供应商的第一个模型也进探测链（有的 VLM 名字不带特征，探测说了算）
  for (const p of providers) {
    if (p.models.length) {
      const m = p.models[0];
      if (!cands.some((c) => c.base === p.base && c.model === m)) {
        cands.push({ name: `${p.name}/${m}`, base: p.base, key: p.key, model: m, why: 'probe-fallback' });
      }
    }
  }
  return cands;
}

async function chat(base, key, model, body, timeoutMs = 12000) {
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, max_tokens: body.max_tokens ?? 8, ...body }),
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  const text = j.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text) throw new Error('empty content');
  return text;
}

export async function probeVision(base, key, model) {
  const t0 = Date.now();
  await chat(base, key, model, {
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Reply with OK' },
          { type: 'image_url', image_url: { url: `data:image/png;base64,${TINY_PNG}` } }
        ]
      }
    ]
  });
  return Date.now() - t0;
}

export async function probeText(base, key, model) {
  const t0 = Date.now();
  await chat(base, key, model, { messages: [{ role: 'user', content: 'Reply with OK' }] }, 10000);
  return Date.now() - t0;
}

let groundCache = null;
let planCache = null;

// grounding：沿探测链找第一个真收图、真回话的模型
export async function resolveGrounding(force = false) {
  if (groundCache && !force) return groundCache;
  const cands = visionCandidates();
  for (const c of cands) {
    if (!c.model) continue;
    try {
      const ms = await probeVision(c.base, c.key, c.model);
      groundCache = { base: c.base, key: c.key, model: c.model, provider: c.name, ms, kind: 'vision-probed' };
      return groundCache;
    } catch (e) {
      // 换下一个候选；不打印密钥
    }
  }
  groundCache = { error: 'no vision-capable model found in current provider pool' };
  return groundCache;
}

// planning：第一个启用供应商的第一个模型（文本即可）
export async function resolvePlanning() {
  if (planCache) return planCache;
  const p = loadProviders().find((x) => x.models.length);
  planCache = p
    ? { base: p.base, key: p.key, model: p.models[0], provider: p.name, kind: 'text-planning' }
    : { error: 'no enabled provider' };
  return planCache;
}

export function describe(g, p) {
  const mask = (b) => b.replace(/\/\/[^/]+@/, '//***@');
  return {
    grounding: g.error ? g : { provider: g.provider, model: g.model, probeMs: g.ms, baseUrl: mask(g.base) },
    planning: p.error ? p : { provider: p.provider, model: p.model, baseUrl: mask(p.base) }
  };
}

// CLI：node model-adapter.mjs --probe
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const provs = loadProviders();
  console.log('enabled openai-compatible providers:', provs.map((p) => p.name).join(', ') || '(none)');
  const cands = visionCandidates(provs);
  console.log('vision candidate chain:');
  for (const c of cands) console.log(`  - ${c.name}  [${c.why}]`);
  const g = await resolveGrounding(true);
  const p = await resolvePlanning();
  console.log('grounding =', JSON.stringify(describe(g, p).grounding));
  console.log('planning  =', JSON.stringify(describe(g, p).planning));
}
