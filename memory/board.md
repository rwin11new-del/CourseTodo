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

- 前端：在 ed5c6f3 基础上修复考试功能盲审全部 3 项阻断与 4 项打磨：saveStoredExams 返回结果且写入失败明确警示并支持重试保存（不伪报成功）、loadStoredExams 按 id 去重/过滤溢出日期（2026-02-30）/挂载不覆盖原 key/显示可关闭修复提示/UUID 生成防撞号、删除考试焦点回退至「添加考试」（并加 key={nextExam.id} 防复用下一场删除按钮）、深色焦点环 --focus-ring（6.32:1）、深浅错误横幅（10.42:1 / 5.29:1）与单点 aria-live。已通过 npm run build、git diff --check 及故障注入 Playwright 回归（0 控制台/页面错误），待复验与合并（工作树 phase1-ui）。
- 后端：阶段 1 SQLite、类型与预览数据，工作树 phase1-data。
- 总控：等待两项自测结果，再将同一候选版本分别交给 A、B。

## 刚干完什么

- 2026-12-27 需求对齐完成，仓库初始化

## 等主人确认

- （暂无）

