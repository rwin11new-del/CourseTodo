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

- 候选分支 phase1-candidate 已合并前端 632b15e：樱花拖尾鼠标停下后已生成花瓣继续摆动下落淡出至清空再停帧（覆盖此前停手立即停帧）、InPlaceModal 关闭零重影（源元素保持隐藏至 205ms 定时结束/卸载，关闭内容 0ms 延迟快速淡出，展开保留 95ms 隔离）、桌面侧栏/分段控件选中态钴蓝强调（浅色 5.99:1，深色 6.20:1）；含此前弹窗双向 Tab/焦点恢复、MeniscusCup 双层波浪遮罩（最低 5.12:1）、侧栏连按方向键及 12 组多比例/缩放适配。main 仍为 fa8c18d，所有工作树保留；由 DeepSeek-V4.1-Flash 总控会话 1634bf7b 唯一收尾。
- 正在只读复验与修复：测试 A 首轮 2327faf 通过（无阻断，2 项 Low）；增量 2327faf..93a61c2 发现 1 项阻断——深色分段控件选中态文字 #8eaeff 对合成背景对比度约 3.39:1（<4.5:1，影响日历/设置/待办三处分段控件），增量其余项（樱花自然下落停帧、弹窗关闭零重影、无回归）通过。Copilot 测试 B（ctx_f49d62f90b50）对 93a61c2 完成独立只读复验：迁移表/FK/停课视图/导航/弹窗焦点/樱花/主题对比度静态核对通过；提出 P1 MeniscusCup 夹在 4–98%（无法显示 0%/100%）、P1 原生窗口 minWidth=920/minHeight=620 无法缩到窄窗；P2 提醒全局设置（提前量/托盘/自启）缺独立持久化表、previewAdapter 仅消费 mockCourses 忽略 mockComponents/mockSessions；Low 非模态 GlassSelect 文档边界 Tab 被吞。前端正修复分段控件对比度、MeniscusCup 端点与非模态 Tab 边界（task_8111bcb73875）；后端正修复 tauri.conf.json minWidth=390/minHeight=450（ctx_eb2a409efe5f）。P2 两项记入阶段二待办。
- 测试 B 固定只用 Copilot 独立会话；**Opus 5.6 测试 B 会话（ctx_5385953776c9 / task_dfc97841272c）的 2327faf 及 93a61c2 任何报告与结论全部作废、不计入验收，不得引用；Opus 会话已停止并禁用。** 最新修复合并后需再交 A/B 只读复验增量和独立盲审，待通过后方可合并 main。
- 独立盲审已完成 2327faf 与增量 93a61c2 两轮，增量通过，唯一保留意见为阶段二范围的前端 SQL 接线/capability，审查工作树 rwin11new-del/phase1-review。
- 盲审复核结论：4 项 app-craft audit FAIL 为脚本单文件目标误报（总控用候选全套源码组装后本地审计 100/100、0 FAIL/0 WARN），浏览器 9 组视口矩阵五页与弹窗通过；其唯一阻断项“前端未接入可调用的 Tauri SQL 权限/持久化”属阶段二范围（计划阶段一用 mock 数据），记入阶段二待办；原生 Tauri 构建因本机缺 Rust 未测。
- 阶段二/三待办记录：全天待办参与冲突检测、课程按学期周次过滤、previewAdapter 接入 mockComponents/mockSessions、前端 SQLite 持久化与 capability。总控将自测合并后候选并请 A/B 增量复验，通过后合并 main → 从 main 启动 Vite 累计可交互预览与同页深浅主题截图 → 向代码项目总工汇报，等主人确认后再清理工作树。不推送 GitHub。
## 刚干完什么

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

- （暂无）
