'use strict';
/**
 * roleplay-companion — 自托管 AI 角色扮演陪伴应用
 * 零依赖：Node >= 18 内置 http + fetch。数据存 data/state.json。
 * 聊天/生图均为 BYOK，兼容 OpenAI 格式接口；无 Key 时进入演示模式。
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;

/* ---------------- 配置 ---------------- */
function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const key = m[1];
    let val = m[2].replace(/^["']|["']$/g, '');
    if (process.env[key] === undefined) process.env[key] = val;
  }
}
loadEnv();

const config = {
  port: Number(process.env.PORT || 3000),
  llmKey: process.env.LLM_API_KEY || '',
  llmBase: (process.env.LLM_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/$/, ''),
  llmModel: process.env.LLM_MODEL || 'Qwen/Qwen3-8B',
  imageKey: process.env.IMAGE_API_KEY || '',
  imageBase: (process.env.IMAGE_BASE_URL || 'https://api.siliconflow.cn/v1').replace(/\/$/, ''),
  imageModel: process.env.IMAGE_MODEL || 'Tongyi-MAI/Z-Image-Turbo',
  contentScale: (process.env.CONTENT_SCALE || 'gentle').toLowerCase() === 'open' ? 'open' : 'gentle',
  characterFile: process.env.CHARACTER_FILE || 'characters/lin-wanqing.json',
};

const character = JSON.parse(fs.readFileSync(path.join(ROOT, config.characterFile), 'utf8'));

/* ---------------- 状态存储 ---------------- */
const DATA_DIR = path.join(ROOT, 'data');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

function freshState() {
  return {
    characterId: character.id,
    intimacy: 0,          // 0-100，陌生人开局
    moodScore: 0,         // -10..10
    scene: 'first-meet',
    messages: [],         // {role:'user'|'assistant', content, ts}
    memories: [],         // {text, ts}
    diary: [],            // {date, text, ts}
    outfitImage: null,    // {date, file, model}
    createdAt: Date.now(),
  };
}
let state;
try {
  state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  if (state.characterId !== character.id) state = freshState();
} catch { state = freshState(); }

function save() {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

/* ---------------- 每日状态（日期种子，零 API 消耗） ---------------- */
function seededPick(seedStr, arr) {
  const h = crypto.createHash('sha256').update(seedStr).digest();
  return arr[h.readUInt32BE(0) % arr.length];
}
function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function seasonOf(month) { // 0-based
  if (month >= 2 && month <= 4) return 'spring';
  if (month >= 5 && month <= 7) return 'summer';
  if (month >= 8 && month <= 10) return 'autumn';
  return 'winter';
}
function dailyState(dateStr = todayStr()) {
  const season = seasonOf(Number(dateStr.slice(5, 7)) - 1);
  const base = `${character.id}:${dateStr}`;
  return {
    date: dateStr,
    outfit: seededPick(base + ':outfit', character.outfitPool[season] || character.outfitPool.spring),
    breakfast: seededPick(base + ':bf', character.foodPool.breakfast),
    lunch: seededPick(base + ':lu', character.foodPool.lunch),
    dinner: seededPick(base + ':di', character.foodPool.dinner),
    mood: seededPick(base + ':mood', character.moodPool),
    activity: seededPick(base + ':act', character.activityPool),
  };
}

/* ---------------- 场景与关系阶段 ---------------- */
const SCENES = [
  { id: 'first-meet', name: '初次见面', unlockAt: 0, opening: '……你好？我们好像不认识吧。你找我有事？' },
  { id: 'chat', name: '日常闲聊', unlockAt: 10, opening: '来了啊。今天过得怎么样？' },
  { id: 'meal', name: '一起吃饭', unlockAt: 20, opening: '这家店我惦记好久了。先说好，辣的我点，你不许拦我。' },
  { id: 'walk', name: '河边散步', unlockAt: 30, opening: '晚风还挺舒服的。走吧，陪我走一圈，你慢慢说。' },
  { id: 'late-night', name: '深夜聊天', unlockAt: 40, opening: '这么晚还不睡……行吧，我也睡不着，陪你聊会儿。' },
  { id: 'banter', name: '互怼模式', unlockAt: 50, opening: '哟，今天又来找怼了？说吧，我听着呢。' },
];
function stageOf(intimacy) {
  if (intimacy < 10) return { key: 'stranger', label: '陌生人', guide: '你们刚认识，她礼貌但有距离，不接受过快的亲昵称呼和油腻调情，会冷淡或怼回去。' };
  if (intimacy < 30) return { key: 'familiar', label: '熟人', guide: '你们已经熟络，她愿意分享日常，会开玩笑，但仍有分寸。' };
  if (intimacy < 50) return { key: 'ambiguous', label: '暧昧', guide: '关系进入暧昧期，她会试探、暗示，在意对方的反应，偶尔吃醋。' };
  if (intimacy < 75) return { key: 'close', label: '亲近', guide: '你们很亲近，她放得开，会撒娇、表达想念和占有欲。' };
  return { key: 'tacit', label: '默契', guide: '你们非常默契，像老夫老妻一样自然，什么都能聊。' };
}

/* ---------------- 人设提示词 ---------------- */
function personaPrompt() {
  const daily = dailyState();
  const stage = stageOf(state.intimacy);
  const scaleLine = config.contentScale === 'open'
    ? '尺度：她是成年人，成年人之间自愿的亲密与成人话题，在关系与气氛到位时可以自然展开，不必刻意回避；低亲密度阶段仍保持距离。'
    : '尺度：她是成年人，可以亲近、调情、暧昧、表达想念和占有欲，但不写露骨的性描写，气氛到了用留白和暗示带过，把话题落回情感与生活。';
  const mem = state.memories.slice(-12).map(m => `- ${m.text}`).join('\n') || '（暂无）';
  return [
    `你正在扮演「${character.name}」，${character.age}岁，${character.tagline}。`,
    `外貌：${character.appearance}`,
    `背景：${character.background}`,
    `性格：${character.personality.join('；')}。`,
    `喜好：${character.likes.join('、')}。讨厌：${character.dislikes.join('、')}。`,
    `说话方式：${character.speechStyle}`,
    `今天是 ${daily.date}。她今天穿：${daily.outfit}；早餐${daily.breakfast}，午餐${daily.lunch}，晚餐${daily.dinner}；状态：${daily.mood}；在忙：${daily.activity}。这些是她的真实日常，聊天时可自然提及，不要生硬汇报。`,
    `当前关系阶段：${stage.label}（亲密度 ${state.intimacy}/100）。${stage.guide}`,
    `当前场景：${(SCENES.find(s => s.id === state.scene) || SCENES[0]).name}。`,
    scaleLine,
    '底线：角色为成年人；只限自愿的互动，尊重她的拒绝；不涉及未成年人与非自愿内容。',
    `她记得的事：\n${mem}`,
    '回复要求：只输出一个 JSON 对象，不要输出其他文字：',
    '{"reply":"她的回复（自然口语，可分段）","intimacyDelta":-2到3的整数（真诚、幽默、尊重边界加分；急色油腻、不尊重拒绝扣分；普通闲聊0或1）,"moodDelta":-2到2的整数,"memory":"值得长期记住的新信息，没有则为空字符串","diary":"若今天发生了值得写进日记的事，写一小段她的日记，否则为空字符串"}',
  ].join('\n');
}

/* ---------------- LLM 调用（OpenAI 格式） ---------------- */
async function callLLM(userText) {
  const history = state.messages.slice(-16).map(m => ({ role: m.role, content: m.content }));
  const res = await fetch(`${config.llmBase}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.llmKey}` },
    body: JSON.stringify({
      model: config.llmModel,
      messages: [{ role: 'system', content: personaPrompt() }, ...history, { role: 'user', content: userText }],
      temperature: 0.85,
      max_tokens: 900,
    }),
    signal: AbortSignal.timeout(90000),
  });
  if (!res.ok) throw new Error(`LLM 接口返回 ${res.status}：${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const raw = data.choices?.[0]?.message?.content || '';
  return parseModelReply(raw);
}
function parseModelReply(raw) {
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const obj = JSON.parse(m[0]);
      if (obj && typeof obj.reply === 'string') {
        return {
          reply: obj.reply,
          intimacyDelta: clampInt(obj.intimacyDelta, -2, 3),
          moodDelta: clampInt(obj.moodDelta, -2, 2),
          memory: typeof obj.memory === 'string' ? obj.memory.trim() : '',
          diary: typeof obj.diary === 'string' ? obj.diary.trim() : '',
        };
      }
    } catch { /* fall through */ }
  }
  return { reply: raw.trim() || '……', intimacyDelta: 0, moodDelta: 0, memory: '', diary: '' };
}
function clampInt(v, lo, hi) {
  const n = Math.round(Number(v) || 0);
  return Math.max(lo, Math.min(hi, n));
}

/* 演示模式：无 Key 时的本地模拟，保证开箱可体验流程 */
function mockReply(userText) {
  const stage = stageOf(state.intimacy);
  const t = userText;
  let delta = 1;
  if (/你好|您好|hi|hello/i.test(t)) delta = 1;
  if (/美女|宝贝|亲爱的|老婆|约吗/.test(t) && state.intimacy < 30) delta = -2;
  if (/谢谢|辛苦|注意身体|早点休息/.test(t)) delta = 2;
  const lines = {
    stranger: ['……嗯，你好。我们好像还不熟吧，你先自我介绍一下？', '你找我有事吗？我刚交完稿，正想歇会儿。'],
    familiar: ['来了啊。我今天画了一上午，眼睛都快瞎了，你呢？', '嗯哼，继续说，我听着呢。'],
    ambiguous: ['你今天怎么这么主动……是不是想我了？', '别光说好听的，周末陪我去淘黑胶。'],
    close: ['想你了。今天累不累？跟我说说。', '过来，陪我窝一会儿，什么都不用做。'],
    tacit: ['回来了？饭在锅里，自己盛。', '你不说我也知道你今天想干嘛。'],
  }[stage.key];
  const reply = lines[state.messages.length % lines.length];
  const memory = /我叫(.{1,8})/.exec(t) ? `对方说他叫${/我叫(.{1,8})/.exec(t)[1]}` : '';
  return { reply, intimacyDelta: delta, moodDelta: delta > 0 ? 1 : -1, memory, diary: '' };
}

/* ---------------- 生图（可选，OpenAI 格式 images 接口） ---------------- */
async function generateOutfitImage() {
  const daily = dailyState();
  if (state.outfitImage && state.outfitImage.date === daily.date) return state.outfitImage;
  const prompt = `Full body shot from head to shoes, photorealistic fashion photography of a youthful ${character.age}-year-old Chinese woman, ${character.appearance} Wearing: ${daily.outfit}. Standing on a city street, entire body visible, soft daylight.`;
  const res = await fetch(`${config.imageBase}/images/generations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.imageKey}` },
    body: JSON.stringify({ model: config.imageModel, prompt, size: '768x1024', n: 1 }),
    signal: AbortSignal.timeout(180000),
  });
  if (!res.ok) throw new Error(`生图接口返回 ${res.status}：${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const item = data.data?.[0] || data.images?.[0] || {};
  const file = `outfit-${daily.date}.png`;
  if (item.b64_json) {
    fs.writeFileSync(path.join(DATA_DIR, file), Buffer.from(item.b64_json, 'base64'));
  } else if (item.url) {
    const img = await fetch(item.url, { signal: AbortSignal.timeout(120000) });
    if (!img.ok) throw new Error(`下载生成图片失败：${img.status}`);
    fs.writeFileSync(path.join(DATA_DIR, file), Buffer.from(await img.arrayBuffer()));
  } else {
    throw new Error('生图接口未返回图片数据');
  }
  state.outfitImage = { date: daily.date, file, model: config.imageModel };
  save();
  return state.outfitImage;
}

/* ---------------- HTTP 服务 ---------------- */
function publicState() {
  const daily = dailyState();
  return {
    character: { name: character.name, age: character.age, tagline: character.tagline, appearance: character.appearance, background: character.background, likes: character.likes, dislikes: character.dislikes },
    intimacy: state.intimacy,
    stage: stageOf(state.intimacy).label,
    moodScore: state.moodScore,
    scene: state.scene,
    scenes: SCENES.map(s => ({ id: s.id, name: s.name, unlockAt: s.unlockAt, unlocked: state.intimacy >= s.unlockAt })),
    daily,
    messages: state.messages.slice(-60),
    memories: state.memories.slice(-30),
    diary: state.diary.slice(-20),
    demoMode: !config.llmKey,
    imageEnabled: Boolean(config.imageKey),
    outfitImage: state.outfitImage && state.outfitImage.date === daily.date ? `/data/${state.outfitImage.file}` : null,
    contentScale: config.contentScale,
  };
}

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let buf = '';
    req.on('data', c => { buf += c; if (buf.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(buf ? JSON.parse(buf) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/api/state' && req.method === 'GET') return sendJson(res, 200, publicState());

    if (url.pathname === '/api/chat' && req.method === 'POST') {
      const { text } = await readBody(req);
      const userText = String(text || '').trim().slice(0, 1000);
      if (!userText) return sendJson(res, 400, { error: '消息不能为空' });
      const result = config.llmKey ? await callLLM(userText) : mockReply(userText);
      state.messages.push({ role: 'user', content: userText, ts: Date.now() });
      state.messages.push({ role: 'assistant', content: result.reply, ts: Date.now() });
      state.intimacy = Math.max(0, Math.min(100, state.intimacy + result.intimacyDelta));
      state.moodScore = Math.max(-10, Math.min(10, state.moodScore + result.moodDelta));
      if (result.memory) state.memories.push({ text: result.memory, ts: Date.now() });
      if (result.diary) state.diary.push({ date: todayStr(), text: result.diary, ts: Date.now() });
      save();
      return sendJson(res, 200, { reply: result.reply, intimacyDelta: result.intimacyDelta, state: publicState() });
    }

    if (url.pathname === '/api/scene' && req.method === 'POST') {
      const { sceneId } = await readBody(req);
      const scene = SCENES.find(s => s.id === sceneId);
      if (!scene) return sendJson(res, 404, { error: '场景不存在' });
      if (state.intimacy < scene.unlockAt) return sendJson(res, 403, { error: `亲密度达到 ${scene.unlockAt} 才能解锁「${scene.name}」，当前 ${state.intimacy}` });
      state.scene = scene.id;
      state.messages.push({ role: 'assistant', content: scene.opening, ts: Date.now() });
      save();
      return sendJson(res, 200, { opening: scene.opening, state: publicState() });
    }

    if (url.pathname === '/api/outfit-image' && req.method === 'POST') {
      if (!config.imageKey) return sendJson(res, 400, { error: '未配置生图 API Key（IMAGE_API_KEY），当前只显示穿搭文字。' });
      const img = await generateOutfitImage();
      return sendJson(res, 200, { url: `/data/${img.file}`, model: img.model, state: publicState() });
    }

    if (url.pathname === '/api/reset' && req.method === 'POST') {
      state = freshState();
      save();
      return sendJson(res, 200, { state: publicState() });
    }

    // 静态文件
    let filePath;
    if (url.pathname === '/') filePath = path.join(ROOT, 'public', 'index.html');
    else if (url.pathname.startsWith('/data/')) filePath = path.join(DATA_DIR, path.basename(url.pathname));
    else filePath = path.join(ROOT, 'public', path.basename(url.pathname));
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404 Not Found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    return res.end(fs.readFileSync(filePath));
  } catch (err) {
    return sendJson(res, 500, { error: String(err.message || err) });
  }
});

if (require.main === module) {
  server.listen(config.port, () => {
    console.log(`roleplay-companion 已启动：http://localhost:${config.port}`);
    console.log(`角色：${character.name}（${character.age}岁）· 尺度：${config.contentScale}`);
    console.log(config.llmKey ? `聊天模型：${config.llmModel} @ ${config.llmBase}` : '未配置 LLM_API_KEY，当前为演示模式（本地模拟回复）。复制 .env.example 为 .env 填入自己的 Key 即可接入真实模型。');
    console.log(config.imageKey ? `生图已启用：${config.imageModel}` : '生图未启用（未填 IMAGE_API_KEY），只显示穿搭文字。');
  });
}

module.exports = { dailyState, stageOf, SCENES, server, config };
