# 课迹 · 项目看板

> 每个工作树 / 分支动工前先读本文件，了解其他人进度、对齐颗粒度；实现者完成一步就更新自己那一行；测试 A/B 的行由总控更新。
> 完整方案：`memory/plan.md`。作息、PDF 格式：见 plan.md 附录。

## 团队与模型

| 部分 | Agent · 模型 | 工作树 |
|---|---|---|
| 项目总控 | DeepSeek · DeepSeek-V4.1-Flash | 主仓库（只改 memory/、合并分支，不写业务代码） |
| 前端工程师（含 UI 美化） | Antigravity · Gemini Helium | phase1-ui（rwin11new-del/phase1-ui） |
| 后端工程师 | Codex · GPT-6.3-Astra | phase1-data（rwin11new-del/phase1-data） |
| 测试工程师 A（双盲） | Claude · Swift-Qwen4 35B A3B 512K | phase1-test-a（rwin11new-del/phase1-test-a） |
| 测试工程师 B（双盲） | Copilot（独立测试会话；主人指定，不使用 Opus） | phase1-test-b（rwin11new-del/phase1-test-b） |
| 独立代码审查员 | Copilot（默认模型，独立盲审会话） | phase1-review（rwin11new-del/phase1-review） |

## 现在在做什么

- 候选分支 phase1-candidate 已合入考试信息前后端及盲审修复：后端 19bd5ea（exams 表/迁移 v2/类型/mockExams/exams.ts 辅助/领域测试）、前端 ed5c6f3（今天页考试卡片、最近考试突出大卡与 30 秒倒计时、过去标已结束并弱化、新增/编辑/两步删除、localStorage 持久化）与 e9051c8（写入失败明确警示并可重试、载入按 id 去重/过滤无效/挂载不覆盖原 key 并提示修复、UUID 防撞号、删除后焦点回退到「添加考试」、深色焦点环 `--focus-ring` 6.32:1、错误横幅 10.42:1/5.29:1、单点 aria-live）；含前端 1b3991e、632b15e 与后端 f2afa63。main 仍为 fa8c18d，所有工作树保留；由 DeepSeek-V4.1-Flash 总控会话 1634bf7b 唯一收尾。
- **阶段一已完成并合并 main**：最终候选 c700619 已通过全部验收（总控 `npm run build`、`node tests/domain.mjs`、全套源码 app-craft 审计 100/100；测试 A 全部通过 0 阻断；Copilot 测试 B 通过仅余非阻断打磨项；独立审查员盲审通过、原 3 项阻断确认修复）。main 分支从 fa8c18d 快进合并到阶段一完整成果；各阶段工作树保留，未推送 GitHub。
- **阶段一累计可交互预览**：`http://127.0.0.1:4310/`（Vite preview，来自 main 构建，当前由 keep-open 终端「课迹阶段一预览」提供服务，含五页、深浅主题、考试信息增删改、焦点/动效/比例自适应）。截图目录：`C:\Users\Qwaoyin\Desktop\课迹阶段一预览\`（today/calendar/todos/stats/settings 深浅各一组，exam-modal 深浅，390×844、1720×720 21:9、1024×768 4:3 比例截图）。
- 已向代码项目总工汇报阶段一成果、预览地址、截图与待主人确认项；等主人确认后再清理工作树，不推送 GitHub。
- 测试 B 固定只用 Copilot 独立会话；**Opus 5.6 测试 B 会话（ctx_5385953776c9 / task_dfc97841272c）的 2327faf 及 93a61c2 任何报告与结论全部作废、不计入验收，不得引用；Opus 会话已停止并禁用。**
- 主人新增【打包与安装】要求，已写入 memory/plan.md 第五节（阶段 6，主人审核通过后执行）：Inno Setup（ISCC）Windows 安装包、向导可选安装路径（默认 Program Files）、自动检测并安装 WebView2 Runtime 与 VC++ 2015–2022 x64 运行库（已存在跳过；在线精简版默认、离线完整版可选）。主人已确认安装 Inno Setup（ISCC：`C:\Users\Qwaoyin\AppData\Local\Programs\Inno Setup 6\ISCC.exe`，已核实存在）；本机仍缺 rustc/cargo，打包前需补齐 Rust 工具链或使用已有构建产物，暂等主人审核通过后再实际打包；不推送 GitHub。
- 阶段二/三待办记录：全天待办参与冲突检测、课程按学期周次过滤、previewAdapter 接入 mockComponents/mockSessions、提醒全局设置（提前量/托盘/自启）持久化、前端 SQLite 持久化与 capability。
## 刚干完什么

- 阶段一最终完成（2026-12-27）：main 合并 c700619 全部成果（五页骨架与设计系统、玻璃动效/零重影/樱花停帧、键盘焦点无障碍、比例自适应与深浅主题、考试信息前后端、SQLite 数据层与迁移 v2、Tauri 配置、app-craft 审计 100/100），双盲测试 A/B 与独立盲审通过；累计预览 `http://127.0.0.1:4310/` 与 15 张截图已交付。

- 前端 38c087b/3d03bd8：弹窗内弹层双向 Tab 焦点顺序与外点关闭焦点恢复（focusOrder.ts、GlassSelect、GlassDatePicker、InPlaceModal）、MeniscusCup 几何中心双层波浪遮罩（去方框/去上浮下沉，全填充段最低对比度 ≥5.12:1，水面下 6.14–9.62:1，动画零漂移）、侧栏同帧连按键盘导航及 12 组多比例/缩放（16:9/16:10/21:9/4:3/390px/720px/80%/125%/150%）比例自适应与 DPR/字体重测；已通过 npm run build、app-craft-pro audit（91/100，FAIL 0）与 Playwright 实测（0 控制台错误），已合并入 phase1-candidate。

- 2026-12-27 总控交接给 DeepSeek-V4.1-Flash，看板团队表更新。

- 98c3e98 已交付键盘焦点、弹层语义和钴蓝/薄荷主题；前端浏览器实测最低对比度 4.82:1。等待独立复验。

- 前端 264e382 已交付透明玻璃控件、主题弹层、对齐、悬停及樱花拖尾。实现者观察到静置 800ms 的绘制计数为 3→3，再次移动后为 4。

- 窄屏导航修复 1a76ad1：实现者已在 Orca 浏览器验证 390、920、1280px 下五页导航，无横向溢出或控制台错误。

- 后端 0968f69：SQLite 插件、启动迁移、离线 CSP 已接线。数据层测试、构建与 Chromium CSP 验证通过。本机缺少 Rust，原生编译与启动落库待验证。

- 首轮盲审未通过。测试 A 的 12 项数据库检查通过，浏览器走查因端口串用中止。A/B 工作树已恢复并核验。

- 测试 B：64623dc 的 16 项浏览器检查通过，无页面或控制台错误。只读指令下达后仅核对既有结果与进程，无新增测试或文件变更。原生 Tauri 构建、系统通知和托盘未测。

- 前端 4e7c681 与后端 6aea7d0 已分别完成阶段一开发和自测。

- 2026-12-27 需求对齐完成，仓库初始化

## 等主人确认

- **阶段一累计可交互预览确认**：请主人打开 `http://127.0.0.1:4310/` 并查看 `C:\Users\Qwaoyin\Desktop\课迹阶段一预览\` 截图，确认是否通过；可选：A) 确认通过并进入阶段二；B) 提出界面/功能修改。推荐 A（验收项已全部通过，已知非阻断项可在阶段二顺带打磨）。
- **是否推送 GitHub**：本地 main 合并已完成，请主人决定是否推送远端（推荐确认预览后再推送）。
- **阶段 6 实际打包**：主人审核通过后执行；本机已有 Inno Setup 6（`C:\Users\Qwaoyin\AppData\Local\Programs\Inno Setup 6\ISCC.exe`），仍缺 Rust 工具链（rustc/cargo 与 MSVC Build Tools）。选项：A) 主人批准安装 Rust 工具链后由后端/总控执行原生构建与 Inno 打包；B) 使用主人已有的构建产物/环境打包。推荐 A 并在阶段二/打包开始前安装。
- 已知非阻断打磨项（阶段二处理）：Toast 操作按钮重试保存后面板内成功提示被即时关闭、存储完全不可用时误显示数据修复提示、全非法存储数组回落为空而非示例、修复提示不含丢弃条数、阶段二数据与能力接线（前端 SQLite 持久化/capability、mockComponents/mockSessions/全局提醒设置表、全天待办冲突检测、课程按周次过滤）。
