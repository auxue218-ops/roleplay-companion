# roleplay-companion

**她不是一上来就对你百依百顺的聊天机器人。你们从陌生人开始，关系靠你一点点刷。**

一个可自托管的 AI 角色扮演陪伴应用：她有自己的性格、喜好、穿搭和日常，会记得你说过的事，会写日记，也会对油腻搭讪翻白眼。真诚、幽默、尊重边界，亲密度才会涨；急色敷衍，她会冷淡、会怼回去、会扣分。

**🔞 支持 NSFW 成人向角色扮演，尺度由你说了算。** 默认是含蓄暧昧版：调情、想念、占有欲都可以，气氛到了留白带过；把配置改成 `open` 后，关系和气氛到位时，成年人之间的亲密话题可以自然、直白地展开，不必刻意回避、不用每次都点到为止。陌生人阶段急色照样被怼、照样扣分——放得开的前提，是先把关系处到位。

> A self-hosted, NSFW-friendly AI companion with a stranger-start relationship system, daily outfits, memory, and a diary. Configurable content scale (tasteful by default, open when you want it). Bring your own API key — free-tier models work fine.

<p align="center">
  <img src="docs/hero.svg" alt="Roleplay Companion · 角色扮演陪伴" width="100%">
</p>

## 和普通聊天机器人有什么不同

大多数陪伴类应用开局就是「亲爱的」，聊一百句和聊第一句没区别。这个项目反着来：

- **陌生人开局**：亲密度从 0 开始，分陌生人 / 熟人 / 暧昧 / 亲近 / 默契五个阶段。她的称呼、态度、能聊的话题都随阶段变化，关系是「处」出来的，不是设定出来的。
- **她有自己的生活**：每天有不同的穿搭、三餐、心情和在忙的事，聊天时会自然带出来，而不是永远围着你转。
- **她记得你**：重要信息自动提取成记忆，下次聊天注入上下文；发生值得记的事，她还会写一小段日记。
- **场景靠解锁**：初次见面、日常闲聊、一起吃饭、河边散步、深夜聊天、互怼模式——亲密度不够，深夜聊天想都别想。
- **🔞 NSFW 尺度可配置**：默认含蓄暧昧，一行配置切换到成人向。尺度随亲密度递进，气氛到了她不躲，关系没到位硬撩只会掉分。
- **角色卡可换**：人设是独立的 JSON 文件，换个人物不用改一行代码。
- **BYOK，免费额度就能跑**：聊天和生图都用你自己的 API Key，兼容 OpenAI 格式接口，硅基流动、智谱等免费模型即可；数据只存你自己的电脑。

示例角色是**林晚晴**：25 岁，绍兴人，独立插画师兼城市专栏作者。聪明、毒舌但有分寸，记仇也记恩，爱吃辣不吃香菜，听黑胶、看老电影，慢热——陌生人面前礼貌但有距离，熟了才放得开。

## 功能一览

| 功能 | 说明 |
| --- | --- |
| 亲密度与心情评分 | 每轮对话由模型评估加减分，尊重边界加分，急色油腻扣分 |
| 五阶段关系 | 陌生人 → 熟人 → 暧昧 → 亲近 → 默契，态度与尺度随阶段递进 |
| 记忆 | 自动提取重要信息并注入后续对话 |
| 日记 | 值得记的事，她会以自己的视角写下来 |
| 每日状态 | 穿搭文字、三餐、心情、活动按日期种子本地生成，每天不同，零 API 消耗 |
| 场景解锁 | 6 个场景按亲密度 0 / 10 / 20 / 30 / 40 / 50 解锁 |
| 🔞 NSFW 尺度可配置 | `CONTENT_SCALE=gentle` 默认含蓄暧昧，改成 `open` 后气氛与亲密度到位可自然展开成人话题 |
| 每日穿搭生图（可选） | 填生图 Key 后按外貌 + 当日穿搭生成全身图，按日缓存 |
| 角色卡 | JSON 人设文件，可复制改造成你自己的角色 |
| 演示模式 | 没填 Key 也能启动，本地模拟回复，先体验完整流程 |
| 零依赖 | 只用 Node 内置模块，连 `npm install` 都不用 |

<p align="center">
  <img src="docs/screenshot.svg" alt="roleplay-companion 手机界面截图" width="390">
</p>

## 一键部署

不想折腾本地环境，点按钮就能上线。三种方式任选，环境变量都可以先留空跑演示模式，之后再补填自己的 Key。

### Render / Railway（云端一键）

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/auxue218-ops/roleplay-companion)
[![Deploy on Railway](https://railway.com/button.svg)](https://railway.com/new/template?template=https://github.com/auxue218-ops/roleplay-companion)

1. 点上面的按钮，用 GitHub 账号登录并授权。
2. 填环境变量：`LLM_API_KEY` 填你自己的聊天模型 Key（硅基流动、智谱等免费额度即可），`LLM_BASE_URL` / `LLM_MODEL` 按所选服务改；生图相关可留空。**也可以全部留空**，先以演示模式上线看看效果。
3. 等部署完成，打开平台给的网址即可，手机浏览器同样好用。之后想补 Key，去平台控制台的 Environment / Variables 里填，重启生效。

> ⚠️ 免费云平台的文件系统可能会在重启或重新部署时重置，聊天记录、亲密度、记忆等存在 `data/state.json` 里的数据可能丢失。先体验、演示没问题；正式长期使用建议用下面的 Docker 挂卷，或在自己电脑本地跑。

### Docker（自己服务器 / NAS / 本地）

```bash
git clone https://github.com/auxue218-ops/roleplay-companion.git
cd roleplay-companion
docker compose up -d
```

打开 http://localhost:3000 即可。没有 `.env` 也能启动（演示模式）；想接真实模型：

```bash
cp .env.example .env   # 填入你自己的 Key
docker compose up -d   # 重新启动生效
```

数据通过卷挂载持久化在项目目录的 `data/` 下，容器重建、升级都不会丢。

## 快速开始（本地运行）

需要 [Node.js](https://nodejs.org/) >= 18。

```bash
git clone https://github.com/auxue218-ops/roleplay-companion.git
cd roleplay-companion
cp .env.example .env   # 填入你自己的 API Key；不填也能跑演示模式
npm start
```

打开 http://localhost:3000 即可，手机浏览器打开同样好用。

- **没填 Key**：演示模式，回复为本地模拟，可以先逛逛界面、试试亲密度和场景解锁。
- **填了 Key**：接入真实模型，重启服务生效。

## 配置

所有配置都在 `.env` 里（模板见 `.env.example`）。Key 只存在你本地，`.env` 已被 `.gitignore` 排除，不会进仓库。

### 聊天模型（必填项之外都可改）

任何兼容 OpenAI `/chat/completions` 格式的接口都可以，改 `LLM_API_KEY`、`LLM_BASE_URL`、`LLM_MODEL` 三项即可：

| 服务 | LLM_BASE_URL | LLM_MODEL 示例 | 备注 |
| --- | --- | --- | --- |
| 硅基流动 | `https://api.siliconflow.cn/v1` | `Qwen/Qwen3-8B` | 有免费模型 |
| 智谱 | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` | 有免费模型 |
| DeepSeek | `https://api.deepseek.com/v1` | `deepseek-chat` | 中文效果好 |
| OpenAI | `https://api.openai.com/v1` | `gpt-4o-mini` | — |

建议选中文能力不错的模型，角色扮演的语气和评分稳定性都会好很多。

### 每日穿搭生图（可选）

填 `IMAGE_API_KEY`、`IMAGE_BASE_URL`、`IMAGE_MODEL` 后，页面会出现「生成今日穿搭图」按钮，调用兼容 OpenAI 格式的 `/images/generations` 接口，按角色外貌 + 当日穿搭生成全身图，每天生成一次并缓存到 `data/`。不填则只显示穿搭文字，其他功能不受影响。

### 其他配置

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 服务端口 |
| `CHARACTER_FILE` | `characters/lin-wanqing.json` | 角色卡路径，换角色改这里 |
| `CONTENT_SCALE` | `gentle` | 🔞 NSFW 成人尺度开关：`gentle` 含蓄 / `open` 成人向，见下 |

### 🔞 成人尺度开关（NSFW）

`CONTENT_SCALE` 控制聊天尺度，在 `.env` 里改一行即可：

```bash
CONTENT_SCALE=open
```

- `gentle`（默认）：含蓄版。可以亲近、调情、暧昧、表达想念和占有欲，但不写露骨描写，气氛到了用留白和暗示带过。适合先当日常陪伴聊。
- `open`：成人向。关系与气氛到位时，成年人之间的亲密话题可以自然、直白地展开，不必刻意回避或转移话题。尺度仍随亲密度递进：陌生人/低亲密度阶段她保持距离，急色油腻照样扣分；暧昧阶段气氛到了她不躲，亲近和默契阶段完全放得开。

改完重启服务生效。注意：**实际尺度同时受你所用模型自身政策约束**——本项目只负责把人设和尺度设定传给模型，模型本身若对成人内容有拦截，回复仍会被它收着。想真正放开尺度，建议选对成人内容更宽松的模型（自托管或宽松政策的 API 都可以，改 `LLM_BASE_URL` / `LLM_MODEL` 即可）。

无论哪种设置，角色均为成年人，且只限自愿的互动；未成年、非自愿相关内容不在本项目支持范围内。

## 换角色

角色卡在 `characters/` 目录下。复制 `characters/lin-wanqing.json` 一份改名，改里面的字段：

- `name` / `age` / `tagline`：名字、年龄、一句话介绍
- `appearance` / `background`：外貌与背景（外貌也会用于穿搭生图提示词）
- `personality`：性格列表，写得越具体，她越不像客服
- `likes` / `dislikes` / `speechStyle`：喜好、讨厌的东西、说话方式
- `outfitPool`（按春夏秋冬）/ `foodPool`（早午晚餐）/ `moodPool` / `activityPool`：每日状态的抽取池，条目越多，每天越不重样

然后把 `.env` 里的 `CHARACTER_FILE` 指向新文件，重启即可。切换角色会自动重置关系数据，从陌生人重新开始。

## 常见问题

**没 Key 能玩吗？**
能。演示模式可以体验界面、亲密度涨跌和场景解锁，但回复是本地模拟的，想真正聊天还是要填一个 Key——上面几家都有免费额度，注册就能领。

**要花多少钱？**
项目本身免费。聊天费用取决于你选的模型，用免费模型就是零成本；每日状态是本地生成的，不消耗 API。生图是可选项，不填不花钱。

**数据存哪？隐私怎么保证？**
聊天记录、亲密度、记忆、日记都在本地 `data/state.json`，穿搭图在 `data/` 下，已被 `.gitignore` 排除。除了你配置的模型接口，本项目不向任何地方发送数据。Key 只在你本地的 `.env` 里。

**想重新开始怎么办？**
点页面里的「重置关系」，或删掉 `data/state.json`，就回到陌生人开局。

**能在手机上用吗？**
界面适配手机宽度。服务跑在你电脑上时，同一局域网内用手机浏览器访问电脑的局域网 IP 加端口即可；一键部署到云端后，直接打开平台给的网址。

**一键部署到云端，数据会丢吗？**
有可能。免费云平台（Render / Railway 免费档）的文件系统通常是临时的，服务重启、重新部署后 `data/state.json` 里的聊天记录、亲密度、记忆可能被重置，相当于关系清零。体验和演示够用；想长期养关系，建议 Docker 部署并挂卷（数据在本地 `data/` 目录），或直接在自己电脑上跑，数据完全在自己手里。

## 项目结构

```
roleplay-companion/
├── server.js               # 服务端（零依赖，Node 内置 http）
├── public/index.html       # 前端单页（适配手机）
├── characters/
│   └── lin-wanqing.json    # 示例角色卡，复制改造成你的角色
├── data/                   # 运行时数据（git 忽略）
├── docs/
│   ├── hero.svg            # README 主图
│   └── screenshot.svg      # 界面截图
├── test/smoke.js           # 冒烟测试
├── Dockerfile              # Docker 镜像（node:20-alpine）
├── docker-compose.yml      # Docker 一键启动：docker compose up -d
├── render.yaml             # Render 一键部署蓝图
├── railway.json            # Railway 部署配置
├── .env.example            # 配置模板
└── package.json
```

## 测试

```bash
npm test
```

会启动服务并验证：每日状态确定性、演示模式聊天与亲密度变化、场景锁定拦截、重置。

## License

[MIT](LICENSE)
