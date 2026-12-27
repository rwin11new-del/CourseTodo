# 课迹 · 项目看板

> 每个工作树 / 分支动工前先读本文件，了解其他人进度、对齐颗粒度；完成一步就更新自己那一行。
> 完整方案：`memory/plan.md`。作息、PDF 格式：见 plan.md 附录。

## 团队与模型

| 部分 | Agent · 模型 | 工作树 |
|---|---|---|
| 项目总控 | Codex · GPT-6.2-Astra | 主仓库（只改 memory/、合并分支，不写业务代码） |
| 前端工程师（含 UI 美化） | Antigravity · Gemini Helium | phase1-ui（rwin11new-del/phase1-ui） |
| 后端工程师 | Codex · GPT-6.3-Astra | 待建 |
| 测试工程师 A（双盲） | Claude · Swift-Qwen4 35B A3B 512K | 待建 |
| 测试工程师 B（双盲） | Copilot（独立测试会话） | 待建 |
| 独立代码审查员 | Copilot（默认模型，独立盲审会话） | 待建 |

## 现在在做什么

- 前端：在 1b3991e 基础上新增今天页【考试信息】功能：Exam 类型、previewAdapter 自动消费 mockExams（附 fallback 四条示例）、localStorage 持久化（course-todo.exams.v1，含恢复示例与优雅降级）、最近考试突出大卡与动态倒计时（30s 自动刷新并在越过当前时间时切换已结束重排）、已结束考试弱化虚线展示（对比度 >= 5.28:1）、InPlaceModal 复用新增/编辑/校验/两步删除确认弹窗。已通过 npm run build、git diff --check、app-craft-pro audit（91/100，FAIL 0）及 Playwright 全量自测（CRUD/持久化/校验/时钟推进切换/深浅对比度/8 视口比例自适应/0 控制台错误），待复验与合并（工作树 phase1-ui）。
- 后端：阶段 1 SQLite、类型与预览数据，工作树 phase1-data。
- 总控：等待两项自测结果，再将同一候选版本分别交给 A、B。

## 刚干完什么

- 2026-12-27 需求对齐完成，仓库初始化

## 等主人确认

- （暂无）

