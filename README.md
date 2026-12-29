# 流殇晓萤_｜Namelessying 个人主页（v4）

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

> 线上主站：[https://www.namelessying.xin](https://www.namelessying.xin)
> 基于 `Vue 3 + Vite 5` 轻量化重构，保留「鸦江初音动态花海」纯赏首屏，搭配清透白雾吸顶导航、横向关于我与能力面板、`namelessying.xin`实用AI工具与互动解谜网站列表、B站自动同步MMD展映、轻音乐八音盒与macOS开源小工具台。

---

## 界面预览

### 纯赏首屏（鸦江初音动态花海 + 白雾吸顶导航）
![纯赏首屏预览](docs/preview/hero.jpg)

### 横向关于我、多色能力面板与网站列表
![关于我与能力面板预览](docs/preview/about-skills.jpg)

### 1+2影院感MMD展映、彩蛋工具台与站内好友链接页
| MMD展映与B站自动同步 | 彩蛋小页、友链入口与macOS工具 |
| :---: | :---: |
| ![MMD展映预览](docs/preview/mmd-cinema.jpg) | ![彩蛋与工具台预览](docs/preview/extras-desk.jpg) |

![站内专属好友链接页预览](docs/preview/friends-page.jpg)

---

## 核心特性

- **纯赏级唯一背景体系**：桌面端保留4K动态视频`miku01.webm`与同帧实截首帧海报（零闪烁、修复缓存卡屏、切离标签页自动暂停省电），小屏触摸设备（`<640px`）自动切换`0001/image.webp`，默认亮度`0.75`，下滑自动施加柔和光学景深。
- **单层白雾浮顶导航 + 定制微控**：液态滑动导航胶囊、24小时实时时钟、`2px`阅读进度细线、首次进站指向八音盒的轻音乐引导气泡（永久记忆不再重复打扰）、统一收纳在微调浮窗内的背景亮度/模糊度/8套本地离线英文与数字字体切换（默认`Plus Jakarta Sans`）、一键清屏纯赏模式与移动端抽屉菜单。
- **全宽横向「关于我」与能力面板**：锁高零跳动16条语录轮播、多色兴趣标签、按时段变色的24小时精密时钟，以及3×2多色刻度条「能力面板（SKILL MATRIX）」。
- **网站列表（可按分类筛选）**：聚合`aidaily`、`timeline`、`clarity`、`quote`、`christmas`五款AI工具动态微场景卡片，以及深黑曜石风格互动解谜入口`pineapple.namelessying.xin`。
- **MMD影院展映 + B站定时同步**：底边齐平1+2构图展示3部镇站代表作（100%原色本地WebP封面 + 纯白底高清灯箱），并通过GitHub Actions计划每2小时检查UID`432231153`的公开投稿，按发布时间同步最近6条（含联合投稿，去重代表作）至`public/data/bilibili-latest.json`。
- **彩蛋与工具台 + 互动小看板**：收录主站公开小页（含「我的赛博火柴盒」）、Notion公开档案与macOS开源小工具；右下角常驻可互动Q版初音小看板，收起后贴边化为半透明恢复小胶囊；完整保留`/secret/`隐藏彩蛋触发机制与`public/`下全部历史子页路径不断链。
- **轻音乐八音盒播放器**：默认静音不打扰，内置3首本地轻音乐曲目位，并支持通过复选框按需追加网易云歌单（`8807017065`）。

---

## 项目结构

```text
ying_home_page/
├── .github/workflows/
│   └── sync-bilibili.yml      # B站投稿定时同步，只有 main 发布数据
├── scripts/
│   └── sync-bilibili.mjs      # 获取投稿列表与原图封面，失败时保留上次快照
├── public/
│   ├── favicon.png            # 圆形头像浏览器标签图标
│   ├── apple-touch-icon.png   # 移动端主屏图标
│   ├── og.jpg                 # 1200×630 Open Graph分享预览图
│   ├── fonts/                 # 8套本地离线WOFF2展示/等宽字体 + 子页所需字体
│   ├── img/                   # 唯一保留背景、代表作WebP封面、小看板与图标资源
│   ├── music/                 # 本地3首轻音乐MP3存放目录
│   ├── data/                  # B站最新投稿JSON快照与本地封面缓存
│   ├── friends/               # 站内专属好友链接页（friends.json数据驱动 + 本地头像缓存）
│   ├── kth/                   # 既有静态子页（完整保留）
│   ├── pineapple/             # 既有静态子页（完整保留）
│   ├── matchbox/              # 既有静态子页（完整保留）
│   ├── sponsor/               # 既有静态子页（完整保留）
│   ├── secret/                # 隐藏彩蛋静态子页（完整保留）
│   ├── messageboard/          # 留言板（接入Giscus + GitHub Discussions永久存储）
│   ├── annual_report/         # 既有静态子页（完整保留）
│   └── smallpig/              # 既有静态子页（完整保留）
└── src/
    ├── main.js
    ├── App.vue
    ├── styles/main.css
    ├── composables/
    │   ├── useClock.js        # 24小时实时时钟与时段配色
    │   └── usePreferences.js  # 本地偏好持久化（亮度/模糊/景深/字体/看板/音乐）
    ├── data/
    │   ├── profile.json       # 个人身份、语录、标签、能力面板与社交链接
    │   ├── sites.json         # 网站列表（AI工具与互动解谜）
    │   ├── mmd.json           # 3部镇站代表作与B站创作入口
    │   ├── extras.json        # 主站公开小页、Notion档案与macOS工具
    │   └── music.json         # 本地曲目、网易云歌单配置与8套离线字体预设
    └── components/
        ├── BackgroundStage.vue
        ├── TopNavBar.vue
        ├── MusicPopover.vue
        ├── AboutSection.vue
        ├── SitesSection.vue
        ├── MmdSection.vue
        ├── ExtrasSection.vue
        ├── MascotCompanion.vue
        └── SiteFooter.vue
```

---

## 本地开发与维护

```bash
# 安装依赖（仅依赖 Vue 3 + Vite 5，无重型UI框架）
npm install

# 启动本地开发服务器
npm run dev

# 构建生产包（输出至 dist/）
npm run build

# 预览生产构建产物
npm run preview

# 手动触发一次B站最新投稿同步
npm run sync:bilibili
```

同步使用 B 站公开空间和投稿搜索接口，无需登录凭据。Actions 计划每 2 小时的第 43 分钟运行，仅检出同步脚本、配置、快照及封面。调度可能延迟或跳过，实际间隔以运行记录为准。可在 Actions → Sync Bilibili Latest MMD 手动运行。分支运行仅检查差异，main 有变更才提交 JSON 与封面。若两路列表均不可用、缺少新封面或最新时间倒退，任务会报错并保留旧数据。首页内嵌发布时的完整快照，滚动至展映区附近再加载封面并校验新版列表。失败时保留已展示的内容，3 秒、15 秒后各重试一次，然后每 5 分钟检查一次。若主动删除最新稿件导致时间倒退，请先核实投稿列表并手动移除快照中的已删除记录。

### 本地轻音乐配置
以下3首MP3已随站点提供。替换时保留原文件名，构建会按新内容生成独立的缓存地址。
- `public/music/hane.mp3`（折戸伸治 - 羽根）
- `public/music/memories.mp3`（Wonder-K - Memories）
- `public/music/sea-you-next.mp3`（麻枝准 - Sea You Next）

### 媒体加载与缓存

- 优先分享 [www.namelessying.xin](https://www.namelessying.xin/)。裸域名的连接和跳转由 DNS 与托管平台处理。
- 首页优先请求屏幕对应的静态壁纸。生产构建将不含外部引用的小型主样式表内联，减少一次首屏往返。进入作品区前约 600 像素再加载作品封面和最新投稿，隐藏看板时不下载看板图片。
- 宽度小于 640px 的触摸屏、减少动效及省流模式保持静态壁纸。桌面不根据网络估算关闭原始 4K 视频。连续断网后支持重连或交互恢复，手动重试至少间隔 15 秒。
- 星屑白夜的页尾预览在距视口 320px 内按需播放。全屏纯享时暂停被遮挡的壁纸和预览，退出后恢复。舞台视频、海报与粒子贴图共用带内容指纹的缓存。
- 生产构建把引用的原始文件按 SHA-256 内容指纹复制到 `dist/media/`，保留原有公开路径。仅构建后的 `/media/`、`/assets/` 使用一年缓存。不要把 HTML 或会变动的 JSON 加入长期缓存规则。
- 八音盒在页面加载后空闲时准备本地曲目元数据，播放时准备下一首。慢速或省流网络跳过预载。第三方歌单仅在启用后请求，外部音源失效时可以切回本地或打开网易云。
- 首访点击「轻启八音盒」直接播放。进度条可拖动定位，松手才跳转。曲目、进度与续播状态保存在当前浏览器的 `ying_home_v4_playback`，约每两秒及离开页面时更新。手动暂停后保留位置并关闭自动续播。浏览器限制自动播放时，点「继续播放」即可。
- 生产环境的 `/media-cache.js` 仅处理同源、带指纹的音视频。首次从头播放时，使用普通 GET 的原始字节流响应 `bytes=0-`。拖动定位时保留原始分段请求，补传范围限制在该段内。传输中断且有强 ETag 时只补请求一次缺失的尾段，核对版本、位置和长度后才拼接。仅完整文件写入缓存。
- 本地音频缓冲连续 8 秒无进展时，保留进度并直接重试原文件一次，动态壁纸的等待时间为 12 秒。国内测速请分别记录页面请求、音乐起播和视频分段，不能把静态首屏耗时当作原片下载耗时。
- 使用 Node.js 22 或更新版本执行 `npm ci`、`npm test`，检查构建、原文件一致性、切歌和分段缓存。预览时关闭“禁用缓存”，分别测试首页初访与回访、手机、切歌和离线播放已缓存媒体。

### 日常内容更新
所有可变文案与链接均已数据化，直接编辑 `src/data/` 下对应JSON文件即可：
- 个人语录、标签与技能：`src/data/profile.json`
- 新增/调整子站卡片：`src/data/sites.json`
- 更换3部MMD代表作：`src/data/mmd.json`
- 维护小页、Notion档案与开源项目：`src/data/extras.json`
- 增删站内好友链接：`public/friends/friends.json`（头像存放在`public/friends/avatars/`）

### 旧版备份说明
本次重构前已在Git中保留完整旧版快照：
- 分支：`backup/v2-legacy`
- 标签：`v2-legacy-backup`

---

## 许可证

本站的原创代码和项目文档采用 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)。授权范围不含音乐、视频、壁纸、头像、字体、图标、商标、第三方代码和外部平台数据。素材来源见下方署名。

## 致谢与资源署名

- 动态背景作品：鸦江老师（`miku01.webm`）
- 顶栏八音盒图标：[Music Box](https://icons8.com/icon/HYXLN238j6gm/music-box) icon by Ayub Irawan via [Icons8](https://icons8.com)
- 社交品牌矢量图标：[RemixIcon](https://remixicon.com/) / [Simple Icons](https://simpleicons.org/)
- 英文与数字开源字体：[Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) & [JetBrains Mono](https://www.jetbrains.com/lp/mono/)（及浮窗内其余7套开源字体，均自托管本地`.woff2`）
