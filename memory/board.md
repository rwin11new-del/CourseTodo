# 课迹 · 项目看板

> 每个工作树 / 分支动工前先读本文件，了解其他人进度、对齐颗粒度；实现者完成一步就更新自己那一行；测试 A/B 的行由总控更新。
> 完整方案：`memory/plan.md`。作息、PDF 格式：见 plan.md 附录。

## 团队与模型

| 部分 | Agent · 模型 | 工作树 |
|---|---|---|
| 项目总控 | DeepSeek · DeepSeek-V4.1-Flash | 主仓库（只改 memory/、合并分支，不写业务代码） |
| 前端工程师（含 UI 美化） | Antigravity · Gemini Helium | phase2-ui-fix（rwin11new-del/phase2-ui-fix）已修复阶段二盲审 2 项阻断与 1 项非阻断：重复导入按归一化学期覆盖更新并去重、载入强制首周周一校验并修复重复学期/孤立课程且给出全局可关闭提示、日历页无固定时段课程按当前选中周过滤。通过 `npm run build`、`node tests/pdf.test.mjs` 5/5、`git diff --check` 与 Playwright 回归（0 控制台/页面错误）。 |
| 后端工程师 | Codex · GPT-6.3-Astra | phase2-data（rwin11new-del/phase2-data）已提交 `bcd1c3e`。测试 B 复测修复完成，首周日期须为有效周一，周次支持中英文分号，三学期课次数不变。按课程记录/固定/无固定/课次/warnings 统计，2025-2026-2 为 24/22/2/226/0，2026-2027-1 为 20/18/2/122/0，2026-2027-2 为 28/25/3/178/0。`node tests/pdf.test.mjs` 5/5，`node tests/domain.mjs`、`npx tsc --noEmit`、Vite 解析模块打包通过。未测浏览器 Worker、Tauri 联调及其他模板。无分隔符网课暂按末三字识别教师。 |
| 测试工程师 A（双盲） | Claude · Swift-Qwen4 35B A3B 512K | phase2-test-a（rwin11new-del/phase2-test-a） |
| 测试工程师 B（双盲） | Copilot（独立测试会话；主人指定，不使用 Opus） | phase2-test-b（rwin11new-del/phase2-test-b） |
| 独立代码审查员 | Copilot（默认模型，全新独立盲审会话） | phase2-review2（rwin11new-del/phase2-review2；旧 phase2-review 盲审因暂停中止） |

## 现在在做什么

- **阶段二开发已完成并合并候选**：后端 `bcd1c3e`（pdfjs-dist 按坐标解析三份真实 PDF：课程/固定/无固定/课次分别 24/22/2/226、20/18/2/122、28/25/3/178，0 警告；周次解析、课次展开、`tests/pdf.test.mjs` 5/5）与前端 `a314c74`（PDF 导入入口、预览确认与行内单课编辑、学期/首周/总周设置、localStorage 课表持久化、今天/日历周月日/统计按学期与周次过滤并合并连续节次、无固定时段课程分区、previewAdapter 读取 mockSemesters）已合并为 `phase2-candidate`（产品候选 `4075622`）。
- 总控自测候选：`npm run build`、`node tests/domain.mjs`、`node tests/pdf.test.mjs`（三份真实 PDF 5/5）通过；Orca 浏览器实测真实 PDF 2026-2027-1 端到端导入（20 门：18 固定 + 2 无固定；首周默认 2026/09/07；日历第 16 周显示合并后的课程块与无固定时段网课）、2026-2027-2（28 门）深色导入预览与取消、2026-2025-2 编辑单课流程、导入后今天/日历/统计数据联动；控制台 0 错误。截图在 `C:\Users\Qwaoyin\Desktop\课迹阶段二预览\`（导入预览深浅、日历周/月深浅、今天深浅、统计深浅、设置、390×844）。
- 阶段二复验（暂停后于 19:29 恢复）：测试 A、Copilot 测试 B 对修复增量 52c170e..c127d0c 均无阻断（A 通过；B 指出日历页无固定课程未按选中周过滤，A 亦提；B 等指出 `2,4周` 简写等非阻断）。全新 Copilot 独立盲审（phase2-review2，ctx_cb26bf35e958）结论不通过：2 项阻断——①同一 PDF 重复导入产生重复学期/重复课程（实测 40 门）②localStorage 持久化校验未强制首周周一；非阻断：底部「其他课程」类型识别偏粗（统称 online）、单文件 app-craft 审计门槛受跨文件误报。已交前端（phase2-ui）修复：重复导入改为按学期覆盖更新并去重、载入校验强制周一与修复提示、日历无固定时段课程按选中周过滤；修复合并后需再交 A/B 增量复验与 phase2-review2 复审，通过后合并 main、推送 GitHub、更新阶段二累计预览与汇报。
- 阶段一工作树（phase1-ui、phase1-data、phase1-test-a、phase1-test-b、phase1-review）已按主人确认清理完毕，主仓库与 memory 报告证据（review 报告在 memory/evidence/phase1/）保留。
- GitHub 私有仓库已创建并推送 main：`https://github.com/rwin11new-del/CourseTodo`（仅 main 分支，未推送阶段工作树分支）。
- 测试 B 固定只用 Copilot 独立会话；**Opus 5.6 测试 B 会话的历史报告与结论全部作废、不计入验收，不得引用。**
- 阶段 6 打包：主人已安装 Rust 工具链（rustc/cargo 1.101.0，`C:\Users\Qwaoyin\.cargo\bin\`，stable-x86_64-pc-windows-msvc），本机已有 MSVC（E:\VS\Community）、WebView2 Runtime 159 与 Inno Setup 6（`C:\Users\Qwaoyin\AppData\Local\Programs\Inno Setup 6\ISCC.exe`）；打包工具已就绪，待阶段二/后续阶段完成后进入原生构建与打包。
- 阶段二/三后续待办：前端 SQLite 持久化与 capability（原生联调）、previewAdapter 接入 mockComponents/mockSessions、全天待办参与冲突检测、全局提醒设置表、深色侧栏浅色胶囊 5.38:1 等非阻断打磨。
## 刚干完什么

- 2026-12-27 前端 `6a9a927`（phase2-ui，修复测试 B 问题）：①【阻断】`ImportPreviewModal`、`SettingsPage` 与 `App` 强制校验首周周一（本地日期 `isMondayIso`，零时区偏移），非周一禁用/拦截保存与导入并显示 `role=alert` 图标+文字提示「首周周一必须是星期一」及「设为该周周一」一键纠正（`snapToMondayIso`）；②【非阻断】`TodayPage` 无固定时段课程改为仅在学期周内且 `weeks` 为空或包含当前周时展示；③ 顺手改善：`formatPdfImportError` 将英文 pdfjs 技术异常映射为友好中文提示，日历页导入错误横幅补齐图标与「重试」按钮。已通过 `npm run build`、`git diff --check`、Playwright 回归（`verify_fixes.py` 8 项 + `verify_phase2.py` 16 项全过，0 控制台/页面错误，新增 4 张回归截图已目视复核）；未改 `src/domain` 与 `src-tauri`。

- 2026-12-27 前端 `a314c74`（phase2-ui）：完成阶段二前端（`pdfjs-dist@4.10.38` + legacy worker、`src/data/pdfImport.ts` 动态 `import.meta.glob` 接入与示例回退、`src/data/timetable.ts` localStorage 持久化与内存降级、`PdfImportControl`、`ImportPreviewModal` 宽版预览确认/行内单课编辑/实时周次预览/剔除撤销/警告展示、日历页与设置页导入入口、今天/日历周月日/统计/待办冲突检测全面接入当前学期与周次过滤及连续节次合并、无固定时段课程独立分区、`previewAdapter` 读取 `mockSemesters`、390px 移动端周视图内滚与课程块衬底防穿透优化）。已通过 `npm run build`、`git diff --check`、Playwright 端到端实测（16 项断言通过，0 控制台/页面错误，12 张截图覆盖深浅主题与 390/720/1024/1280/1720px）；`app-craft-pro audit.mjs` 90/100（17/18 PASS、0 WARN，仅 A13 正则误报 `ariaLabel` 属性名，实际闭源字体命中 0）；未改 `src/domain` 与 `src-tauri`。真实 PDF 端到端待后端 `bcd1c3e` 合并后由总控/审查员复测。

- 2026-12-27 阶段一收尾与阶段二启动：保留盲审报告证据（`2b7279b`）；创建 GitHub 私有仓库 `rwin11new-del/CourseTodo` 并推送 main；清理 phase1 五个工作树与工作树分支；更新 plan.md 写入阶段二契约与验收；派发 phase2-ui / phase2-data。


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

- **阶段二累计预览确认**（待复验/盲审/合并 main 后提供地址与截图）：课表 PDF 导入、预览确认与单课编辑、日历/今天/统计课程显示、无固定时段课程。
- **阶段 6 实际打包**：Rust 工具链、MSVC、WebView2、Inno Setup 6 已就绪，待阶段二及后续阶段完成并经主人确认后执行原生构建与打包。
- 已知非阻断打磨项（后续阶段处理）：阶段二/三后续待办（前端 SQLite 持久化与 capability、mockComponents/mockSessions 进一步接入、全天待办参与冲突检测、全局提醒设置表、深色侧栏浅色胶囊 5.38:1、Toast 重试提示等）。
