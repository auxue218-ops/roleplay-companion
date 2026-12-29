'use strict';
/* 冒烟测试：演示模式下验证每日状态、聊天亲密度、场景锁定、重置。 */
process.env.PORT = '0';
delete process.env.LLM_API_KEY;
delete process.env.IMAGE_API_KEY;
const assert = require('assert');
const { dailyState, stageOf, server } = require('../server.js');

async function main() {
  // 每日状态确定性：同一天两次结果一致，不同日期大概率不同
  const a = dailyState('2026-12-29');
  const b = dailyState('2026-12-29');
  assert.deepStrictEqual(a, b, '同一天每日状态应一致');
  assert.ok(a.outfit && a.breakfast && a.mood, '每日状态字段齐全');
  console.log('✓ 每日状态确定性', a);

  // 阶段划分
  assert.strictEqual(stageOf(0).label, '陌生人');
  assert.strictEqual(stageOf(80).label, '默契');
  console.log('✓ 关系阶段划分');

  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const post = async (p, body) => {
    const res = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    return { status: res.status, data: await res.json() };
  };

  // 首页可打开
  const home = await fetch(base + '/');
  assert.strictEqual(home.status, 200);
  assert.ok((await home.text()).includes('角色扮演陪伴'));
  console.log('✓ 首页可打开');

  // 初始状态：陌生人、演示模式、生图未启用
  await post('/api/reset');
  let st = await (await fetch(base + '/api/state')).json();
  assert.strictEqual(st.intimacy, 0);
  assert.strictEqual(st.stage, '陌生人');
  assert.strictEqual(st.demoMode, true);
  assert.strictEqual(st.imageEnabled, false);
  console.log('✓ 初始状态：陌生人开局、演示模式');

  // 场景锁定：亲密度 0 不能进深夜聊天
  const locked = await post('/api/scene', { sceneId: 'late-night' });
  assert.strictEqual(locked.status, 403);
  console.log('✓ 场景锁定拦截：', locked.data.error);

  // 演示聊天：礼貌打招呼加分
  const chat1 = await post('/api/chat', { text: '你好，我叫阿明，刚搬到这附近' });
  assert.strictEqual(chat1.status, 200);
  assert.ok(chat1.data.reply.length > 0);
  assert.ok(chat1.data.state.intimacy > 0, '亲密度应上升');
  assert.ok(chat1.data.state.memories.some(m => m.text.includes('阿明')), '记忆应提取名字');
  console.log('✓ 演示聊天：回复「' + chat1.data.reply + '」亲密度→' + chat1.data.state.intimacy + '，记忆已提取');

  // 油腻发言扣分
  const before = chat1.data.state.intimacy;
  const chat2 = await post('/api/chat', { text: '美女，约吗' });
  assert.ok(chat2.data.state.intimacy < before, '油腻发言应扣分');
  console.log('✓ 油腻发言扣分：亲密度 ' + before + ' → ' + chat2.data.state.intimacy);

  // 无生图 Key 时友好报错
  const img = await post('/api/outfit-image');
  assert.strictEqual(img.status, 400);
  console.log('✓ 无生图 Key 友好报错：', img.data.error);

  // 重置
  const reset = await post('/api/reset');
  assert.strictEqual(reset.data.state.intimacy, 0);
  assert.strictEqual(reset.data.state.messages.length, 0);
  console.log('✓ 重置回到陌生人');

  server.close();
  console.log('\n全部冒烟测试通过。');
}
main().catch(e => { console.error('测试失败：', e); process.exit(1); });
