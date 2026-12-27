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
| 测试工程师 B（双盲） | Copilot（独立测试会话） | phase1-test-b（rwin11new-del/phase1-test-b） |
| 独立代码审查员 | Copilot（默认模型，独立盲审会话） | phase1-review（rwin11new-del/phase1-review） |

## 现在在做什么

- 总控已由 DeepSeek-V4.1-Flash 接手。产品候选为 7657c29，候选分支最新提交 b4ff7f2 仅更新看板。main 仍为 fa8c18d，所有工作树保留。
- 原前端会话 ctx_a8eddab406c1 因 Orca 重启被停止，任务 task_7652dc01e048 状态为 blocked；其 phase1-ui 工作树留有未提交修订（focusOrder.ts、GlassSelect/GlassDatePicker 的 Tab 焦点、AppShell 侧栏方向键改用 activeElement、MeniscusCup 水波穿越时加玻璃底），最后一次 npm run build 通过但浏览器复测、提交与看板未完成。
- 总控已重新派前端在其工作树收尾验证并提交；主人新增比例自适应要求（不同宽高比/DPI、窗口缩放时五页布局、导航、卡片、弹窗、日历/待办网格、滑块与悬停动效不错位，需在 16:9、16:10、21:9、4:3、窄窗与浏览器缩放下真实浏览器截图验收），已转交前端纳入本轮。
- 完成后按流程做测试 A/B 双盲只读复验、独立盲审、合并 main、累计可交互预览（含同页深浅主题截图）。A/B 只读。

## 刚干完什么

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
