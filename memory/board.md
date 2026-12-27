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

- 前端：已完成键盘无障碍修复（侧栏 tablist/roving tabindex、分段焦点同步、开关可访问名、日期 PageUp/PageDown 截断跨年及 grid/row/gridcell、下拉 aria-activedescendant、模态框焦点约束与返回）及 60/30/10 钴蓝 #3765F6/薄荷绿 #70FC8E 色板与圆角层级统一，待合并（工作树 phase1-ui）。
- 后端：阶段 1 SQLite、类型与预览数据，工作树 phase1-data。
- 总控：等待两项自测结果，再将同一候选版本分别交给 A、B。

## 刚干完什么

- 2026-12-27 需求对齐完成，仓库初始化

## 等主人确认

- （暂无）

