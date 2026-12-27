# 课迹 · 项目看板

> 每个工作树 / 分支动工前先读本文件，了解其他人进度、对齐颗粒度；实现者完成一步就更新自己那一行；测试 A/B 的行由总控更新。
> 完整方案：`memory/plan.md`。作息、PDF 格式：见 plan.md 附录。

## 团队与模型

| 部分 | Agent · 模型 | 工作树 |
|---|---|---|
| 项目总控 | DeepSeek · DeepSeek-V4.1-Flash | 主仓库（只改 memory/、合并分支，不写业务代码） |
| 前端工程师（含 UI 美化） | Antigravity · Gemini Helium | phase34-ui（rwin11new-del/phase34-ui）已完成今天页「假期倒计时 / 即将到来的假期」区块：`getUpcomingHolidays`（汇总全部学期寒暑假/覆盖假期 + 未来 365 天法定节假日并合并同名连续日，进行中优先再按开始日期升序）、`UpcomingHolidaysSection`（每 30s 刷新，主卡突出下一个/进行中假期 + 其余紧凑两列卡片，390px 自适应单列，空态友好）、深浅主题高对比翡翠玻璃样式。`npm run build`、`git diff --check`、Playwright 11/11（0 控制台/页面错误，4 张截图复核）通过。未改 `src-tauri` 与 `src/domain`。 |
| 后端工程师 | Codex · GPT-6.3-Astra | phase34-data（rwin11new-del/phase34-data） |
| 测试工程师（简化后单人） | Copilot（独立测试会话；主人指定，不使用 Opus；阶段二后不再 A/B 双盲多轮） | 阶段三起每阶段新建 |
| 独立代码审查员（轻量盲审） | Copilot（默认模型，独立会话；只报阻断性功能/数据丢失/安全问题） | 阶段三起每阶段新建 |

> 流程简化（主人 2026-12-27 指示，已写入 plan.md）：每阶段 1 次快速只读功能测试（单人 Copilot）+ 1 次轻量盲审（只报阻断）；只验证核心日常功能，跳过极端边界/像素对比度/多比例全矩阵/增量反复复验；非阻断不阻塞合并；通过后直接合并 main、推送 GitHub、更新累计预览并汇报，然后进入下一阶段。

## 现在在做什么

- **阶段二开发已完成并合并候选**：后端 `bcd1c3e`（pdfjs-dist 按坐标解析三份真实 PDF：课程/固定/无固定/课次分别 24/22/2/226、20/18/2/122、28/25/3/178，0 警告；周次解析、课次展开、`tests/pdf.test.mjs` 5/5）与前端 `a314c74`（PDF 导入入口、预览确认与行内单课编辑、学期/首周/总周设置、localStorage 课表持久化、今天/日历周月日/统计按学期与周次过滤并合并连续节次、无固定时段课程分区、previewAdapter 读取 mockSemesters）已合并为 `phase2-candidate`（产品候选 `4075622`）。
- 总控自测候选：`npm run build`、`node tests/domain.mjs`、`node tests/pdf.test.mjs`（三份真实 PDF 5/5）通过；Orca 浏览器实测真实 PDF 2026-2027-1 端到端导入（20 门：18 固定 + 2 无固定；首周默认 2026/09/07；日历第 16 周显示合并后的课程块与无固定时段网课）、2026-2027-2（28 门）深色导入预览与取消、2026-2025-2 编辑单课流程、导入后今天/日历/统计数据联动；控制台 0 错误。截图在 `C:\Users\Qwaoyin\Desktop\课迹阶段二预览\`（导入预览深浅、日历周/月深浅、今天深浅、统计深浅、设置、390×844）。
- **阶段二已完成并交付**：main 已合并 `b9734e4` 并推送 GitHub（`https://github.com/rwin11new-del/CourseTodo`）。阶段二成果：PDF 课表按坐标解析（三份真实 PDF 课程/课次 24/22/2/226、20/18/2/122、28/25/3/178，0 警告）、导入预览与单课编辑、首周周一强制校验、重复导入幂等覆盖、localStorage 持久化与修复提示、学期切换、今天/日历周月日/统计按周次过滤与连续节次合并、无固定时段课程按周过滤；测试 A/B 最终增量均通过、独立盲审阻断已修复；累计预览 `http://127.0.0.1:4310/`，截图 `C:\Users\Qwaoyin\Desktop\课迹阶段二预览\`。
- **阶段三+四已完成并合并到本地 main（`ee0880f`，尚未推送 GitHub，遵守验收前不上传）**：待办分组/全天与时段/冲突弹窗（含编辑保留草稿、确认仍保存）、调课/停课/补课与恢复、提醒设置与 30 秒提醒（含全天待办按本地 09:00 提醒）、原生接线（前端 `src/data/native.ts` 调用 Rust 命令 `set_autostart`/`set_tray_resident`/`send_desktop_notification`，窗口关闭隐藏到托盘/禁用常驻退出）；打包脚本 `installer/course-todo.iss`、`installer/build.ps1` 已准备（自选路径、WebView2/VC++ 检测自动安装、快捷方式/卸载/x64，ISCC 编译验证通过）。测试：`npm run build`、`node tests/domain.mjs`、`node tests/phase34.test.mjs` 4/4、`node tests/pdf.test.mjs` 5/5、`cargo check` 全部通过；1 次 Copilot 快速冒烟发现的全天提醒缺失与 1 次轻量盲审指出的原生接线阻断均已一次修复。累计可交互预览 `http://127.0.0.1:4310/`（阶段一至四全部成果），关键截图 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`（9 张）。
- 阶段一工作树（phase1-ui、phase1-data、phase1-test-a、phase1-test-b、phase1-review）已按主人确认清理完毕，主仓库与 memory 报告证据（review 报告在 memory/evidence/phase1/）保留。
- GitHub 私有仓库已创建并推送 main：`https://github.com/rwin11new-del/CourseTodo`（仅 main 分支，未推送阶段工作树分支）。
- 测试 B 固定只用 Copilot 独立会话；**Opus 5.6 测试 B 会话的历史报告与结论全部作废、不计入验收，不得引用。**
- 阶段 6 打包：Rust 工具链（rustc/cargo 1.101.0，`C:\Users\Qwaoyin\.cargo\bin\`）、MSVC、WebView2 159、Inno Setup 6（`C:\Users\Qwaoyin\AppData\Local\Programs\Inno Setup 6\ISCC.exe`）均已就绪；Inno Setup 6 脚本与构建脚本已完成（`installer/course-todo.iss`、`installer/build.ps1`，支持 `DisableDirPage=no` 自选路径、WebView2/VC++ 注册表检测与随包/官方下载静默安装、失败中止、快捷方式/卸载/x64；验证编译在线版 4.69MB 与离线版通过，脚本无发布）。**主人指令：打包与上传前必须先给主人预览验收——阶段三+四合并到本地 main 后先启动最新累计可交互预览与关键截图交主人验收；验收通过前不执行最终 Inno Setup 打包、不推送/上传剩余提交与安装包到 GitHub；验收通过后立即执行 Tauri 构建（installer/build.ps1）、Inno Setup 打包并推送/上传交付。**
- 阶段二/三后续待办：前端 SQLite 持久化与 capability（原生联调）、previewAdapter 接入 mockComponents/mockSessions、全天待办参与冲突检测、全局提醒设置表、深色侧栏浅色胶囊 5.38:1 等非阻断打磨。
- **主人界面修订已完成并合并本地 main（`64ab41f`，尚未推送，待主人再次验收）**：透明液态玻璃分段滑块/开关、桌面侧栏与 390px 移动底栏浮动玻璃导航胶囊 + 滑动透镜指示器动画（拉伸/回弹、可打断、减少动态效果降级）、柔和焦点环；首页 mockCourses 标签按主人撤销保持原样。预览 `http://127.0.0.1:4310/` 与截图 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\` 已更新，快速冒烟通过（真实 PDF 导入 20 门、深浅/移动/滑块/开关正常，0 控制台错误）；验收通过后再最终打包与推送。
## 刚干完什么

- 2026-12-27 前端（phase34-ui，今天页假期倒计时与即将到来的假期列表）：① `src/data/calendarExtras.ts` 新增 `getUpcomingHolidays`（覆盖全部 `allSemesters` 寒暑假/用户覆盖 + 未来 365 天法定节假日扫描并合并连续同名日期；仅保留 `endDate >= todayIso`，进行中优先、再按开始日期升序与名称稳定排序；未开始 `还剩 X 天 Y 小时`/`X 小时 Y 分钟`/`X 分钟`，进行中 `进行中 · 还剩 X 天`/`最后一天`，日期 `YYYY/MM/DD` 或区间）；② 新增 `src/components/today/UpcomingHolidaysSection.tsx`（30 秒自动刷新并清理定时器，最近一项突出翡翠玻璃主卡，其余紧凑卡片网格，空态「近期没有即将到来的假期」）；③ 接入 `TodayPage.tsx`（位于纪念日卡片后）并在 `base.css` 增加 `≤860px` 单列响应式规则。已通过 `npm run build`、`git diff --check`、Playwright 11/11（含浅色元旦倒计时、深色进行中优先+双学期假期+清空覆盖回退、不足 24h 小时分钟、390px 无横向溢出，0 控制台/页面错误，4 张截图复核）；未改 `src-tauri` 与 `src/domain`。

- 2026-12-27 前端（phase34-ui，今天页徽标/明日课程/调停课修复 + 考试类型/假期天数/多天调休黄标 + 导航折叠）：① 今天页徽标：周次固定 `第 N 周`（蓝）或 `未开学`（灰），移除后置假期名与重复「加课 · 加课」；统一单一状态胶囊（`学期中` / `加课`琥珀 / `调休`琥珀 / 假期绿）；② 今日课程为空或已结束时，主展示区与列表切换为 `明日课程`（`明天 · M 月 D 日 周X`），保留徽标/考试/纪念日/待办基于当天；③ 修复调/停课原课仍显示：`adjustments.ts` 让 `makeupFollowWeekdays` 遵守取消/调课覆盖，合并连堂课记录 `mergedSourceIds` / `extraCourseIds` 确保整块隐藏与恢复；④ 考试类型管理（`Exam.type` 缺省兼容 `期末考试`、内置 `半期考试`/`期末考试` 不可删、自定义存 `course-todo.exam-types.v1`、`ExamModal` 用 `GlassSelect`、设置页增删管理）；⑤ 默认假期开始仅按最后一场 `期末考试` 估算（+2h），忽略半期/自定义；`getVacationDayProgress` 在 active teaching week 且无用户覆盖时不显示重叠默认假期；⑥ 今天页假期期间显示「假期名 · 已放假 X 天 · 还剩 Y 天」；⑦ `AdjustDaysModal` 支持多天起止区间 + 可选星期筛选批量添加、行内编辑与删除，调休与加课在弹窗/今天页/日历统一黄色系（`cal-tag-amber`）；⑧ 桌面侧栏折叠为 72px 窄图标栏与 390px 移动底栏隐藏/悬浮恢复按钮（`course-todo.nav-ui.v1` 持久化，适配 `prefers-reduced-motion`）。已补齐 `icons.tsx` 的 `ChevronUp` 导出；通过 `npm run build`、`git diff --check`、Playwright 24/24（0 控制台/页面错误，6 张截图复核）；未改 `src-tauri` 与 `src/domain`。

- 2026-12-27 前端（phase34-ui，全局自定义液态玻璃时间选择器）：① 新增 `src/components/ui/GlassTimePicker.tsx`（portal + 视口 clamp + 两列 00–23/00–59 圆形 `34×34` `50%` 透明液态玻璃按钮 + 柔和边缘高光与阴影 + 选中项居中滚动 + 方向键/Home/End/Tab/Escape/外点关闭）；② 替换 `CreateTodoModal.tsx`（普通/批量起止时间）与 `SettingsPage.tsx`（假期可选开始时间 + 12 节作息 24 个时间框）全部 5 处原生 `input[type="time"]`，全局搜索确认 0 残留；③ 复核 `GlassSelect` 胶囊项（`999px`）与 `GlassDatePicker` 圆形日格（`999px`、`34×34`）及 `.glass-dp-link`（`999px`）均无方形黑框。已通过 `npm run build`、`git diff --check`、Playwright 9/9（0 控制台/页面错误，4 张截图复核）；未改 `src-tauri` 与 `src/domain`。

- 2026-12-27 前端（phase34-ui，三项追加与顶栏/设置收口）：① 今天页新增「纪念日」卡片（`AnniversariesSection.tsx`），每 60s 刷新展示已过/还剩/就是今天，空态提示与跳转设置按钮，与设置/日历共用 `calendarExtras.anniversaries`；② `calendarExtras.ts` 新增 `getStatusDisplay`，今天页与日历页共用：教学周内遇法定节日或调休 rest day 显示「第 N 周 · 假期名」（如「第 13 周 · 国庆节」），寒暑假显示假期名；③ `CreateTodoModal.tsx` 新增普通/批量滑块（编辑态隐藏）、起止日期/单双周/星期多选/全天或时段/实时「将生成 N 条待办」预览与上限校验（≤1000），`generateBatchTodoDates` 按开始日所在自然周为第 1 周交替单双周，`ConflictDialog` 支持 `仍要创建（N 条）` 并保留草稿；④ 移除顶栏 `h1.page-title` 与学期下拉、移除日历页「导入课表 PDF」按钮，全部学期切换/编辑（名称、首周周一、总周数）与课表导入统一到设置页并持久化至 `course-todo.timetable.v1`。已通过 `npm run build`、`git diff --check`、Playwright 13/13（含 2026-01-01~2027-01-01 双周周三 13:00-15:00 生成 26 条与冲突弹窗、`第 13 周 · 国庆节`、0 控制台/页面错误，5 张截图）；未改 `src-tauri` 与 `src/domain`。

- 2026-12-27 前端（phase34-ui，界面修订与日历扩展）：① UI 修订：深色玻璃通透化（降透明度与 blur，保留清晰对比度）；`GlassSelect` 菜单项统一透明液态玻璃胶囊（`999px`）；`GlassDatePicker` 日格改为正圆（`34×34`、`999px`）；设置页 12 节作息网格扩宽至 `minmax(min(276px, 100%), 1fr)` 确保 `HH:mm` 完整不裁切；`.content-stage` 增加 `scrollbar-gutter: stable` 彻底消除日历月/周/日切换跳动（实测 `title`/`toolbar`/`seg` 坐标零偏移）。② 新增日历扩展（`lunar-typescript@1.9.0`、`src/data/calendarExtras.ts`、`course-todo.calendar-extras.v1`）：农历与法定节假日（元旦/除夕/春节/清明节/劳动节/端午节/中秋节/国庆节）；寒暑假默认推算（末场考试+2h 至下学期首周周一）与按学期覆盖/恢复默认；纪念日增删与日历展示；首页与日历原「未开学」替换为具体假期名称（如「寒假」「暑假」或覆盖名）；四色语义（上课蓝/假期节日调休绿/考试加课补课琥珀/未导入 mock 红）；首页新增「设置调休」弹窗（`AdjustDaysModal`）支持调休隐藏常规课与加课按星期套课并联动日历/提醒/冲突检测。已通过 `npm run build`、`git diff --check`、Playwright 15/15（0 控制台/页面错误，8 张截图复核）；未改 `src-tauri` 与 `src/domain`。

- 2026-12-27 前端（phase34-ui，首页 mock 标签修订）：`src/pages/TodayPage.tsx` 中 `dataSource === 'domain-mock'` 标签改为「暂时接入 mockCourses · 未导入课表 · 仅供展示」，`src/styles/base.css` 新增专用半透明红玻璃样式 `.tag-pill-mock-warn`（含深色变体，浅色实测对比度 5.14:1、深色 6.22:1）；`imported`「已导入课表」与其他页面保持不变。已通过 `npm run build`、`git diff --check`、Playwright 浅/深截图核对（0 控制台/页面错误）。

- 2026-12-27 前端（phase34-ui，主人验收 UI 修订）：① 分段滑块（`SegmentedDroplet`）与开关（`.glass-switch`）升级为 iOS 27 透明液态玻璃胶囊风格，去除硬蓝描边；② 桌面侧栏（`.nav-active-pill`）与 390px 移动浮动液态玻璃底栏（新增 `layoutId="mobile-active-pill"` 共享布局滑动透镜）统一液态玻璃指示器，增加弹簧拉伸/回弹与选中图标 `scale(1.08)` 反馈，接入 `useReducedMotion()` 兼容减少动态效果；③ 全局 `:focus-visible` 改为柔和细光晕环，键盘焦点清晰且消除选中态粗蓝外框；④ 按主人最新撤销指令，首页与设置页 `dataSource` 标签（`已接入 mockCourses` / `src/domain/mock.ts`）保持原样。已通过 `npm run build`、`git diff --check`、Playwright 实测（0 控制台/页面错误）与 6 张浅/深/390px 截图核对；实测 PNG 像素对比度：浅色侧栏 7.44:1、浅色主题滑块 7.36:1、浅色底栏 7.44:1、深色侧栏 6.77:1、深色主题滑块 5.07:1、深色底栏 6.41:1。

- 2026-12-27 前端（phase34-ui，修复盲审阻断与冒烟问题）：① 新增 `src/data/native.ts`（无新增依赖），通过 `window.__TAURI_INTERNALS__?.invoke` 封装 `isTauriRuntime`、`syncAutostartNative`（`set_autostart`）、`syncTrayResidentNative`（`set_tray_resident`）与 `sendDesktopNotification`（`send_desktop_notification`，非 Tauri 回落 `Notification` API），全部 try/catch 安全降级；② `src/App.tsx` 启动与设置变更时同步托盘/自启到原生，提醒触发统一走 `sendDesktopNotification` 消除重复 `new Notification`；③ `src/App.tsx` 提醒检查纳入 `todo.allDay`（按本地 09:00 应用 `todoLeadMinutes` 并保持同项同日去重）；④ `src/pages/SettingsPage.tsx` 说明文字更新为「桌面端原生生效（托盘常驻/开机自启）」及全天 09:00 提示。已通过 `npm run build`、`git diff --check`、Playwright 专项 10/10（0 控制台/页面错误）；未改 `src/domain` 与 `src-tauri`。

- 2026-12-27 前端（phase34-ui）：完成阶段三+四核心前端功能：① 待办模块（`src/data/todos.ts`、`course-todo.todos.v1` 持久化与优雅降级；`TodosPage` 支持新建/重命名/删除分组，删组保留待办并归入「未分组」；`CreateTodoModal` 兼任新建/编辑与草稿保留；`detectTodoConflicts` 支持全天与全天/定时/课程全冲突检测且编辑排除自身；`ConflictDialog` 区分「仍要创建/仍要保存」；`TodayPage` 显示全部/已完成/剩余计数并联动）；② 调课/停课/补课（`src/data/adjustments.ts`、`course-todo.adjustments.v1`、`getEffectiveCoursesForDate`；`CourseDetailModal` 表单含原/目标日期、起止节次起止时间显示、地点、备注、保存与清除恢复；日历周/月/日与今天页同步应用并展示 `[调]`/`[补]` 徽标及「本周期已调整」一键恢复栏）；③ 提醒与托盘/自启设置（`src/data/reminders.ts`、`course-todo.reminders.v1`、每 30 秒检查今日课程与定时待办触发应用内玻璃 toast 与已授权 Notification，同项同日不重复，关闭停用并清理定时器；托盘/自启标注原生生效）。已通过 `npm run build`、`git diff --check`、Playwright 端到端 28/28（0 控制台/页面错误，5 张截图复核）；未改 `src/domain` 与 `src-tauri`。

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

- **主人追加：主页假期倒计时与即将到来的假期列表（进行中）**：今天页新增假期倒计时区块，展示寒暑假/设置假期与法定节假日列表，按距离最近排序（最近/进行中在上），每项显示假期名、还剩 X 天 Y 小时（进行中显示剩余天数）、起止日期，自动随时间更新，无未来假期显示空状态；已交原前端快速实现并自测，完成后合并本地 main、更新累计预览与截图交主人再次验收；验收前不打包不上传。
- **本轮全部修订已完成并合并本地 main（待主人再次验收，未打包未上传）**：前端 `fd5edcc` + 后端 `da4cdf1`（合并后含看板提交）——①今天页：加课只显示「加课」（无中点/名字）、周次徽标仅「第 N 周」/未开学灰色「未开学」、日期右侧统一状态胶囊（学期中/具体假期名/加课/调休琥珀）、今天课程结束后主页改示明天课程、修复停课/调课后原课次隐藏且仅新调课时间显示（合并连续节次与持久化正确）；②考试类型：Exam 增加 type（默认兼容期末考试），内置半期考试/期末考试，设置页「考试类型管理」可增删自定义类型、考试弹窗可选、排序与倒计时不变；③默认假期只按最后一场「期末考试」结束（+2h）到下一学期第一周周一，半期/月考/自定义不计入，用户覆盖优先（前后端一致）；④假期期间今天页显示假期名+已放假/还剩天数（实测寒假 · 已放假 7 天 · 还剩 76 天）；⑤调休/补课支持多天（多选/区间/星期筛选/多条记录，列表可编辑删除），日历与首页统一黄色/琥珀联动；⑥桌面侧栏折叠/展开按钮（展开↔72px 窄图标栏，键盘与提示保留）与移动底栏隐藏/恢复浮动按钮，状态 `course-todo.nav-ui.v1` 持久化，内容自适应无溢出。总控自测 `npm run build`、`node tests/domain.mjs`、phase34 4/4、calendar 6/6、PDF 5/5、`cargo check` 全通过；Orca 浏览器冒烟：今天页显示灰色未开学/寒假/假期倒计时/期末考试类型标签/明日课程；设置页考试类型管理（内置 2）+ 寒暑假设置 + 已自定义覆盖生效；0 控制台错误；截图 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\r8-*`（today、holiday-countdown、settings-exam-types 等）。累计预览 `http://127.0.0.1:4310/` 已更新。**验收通过后立即执行最终 Tauri 构建、Inno Setup 打包并推送 GitHub 交付安装包；验收前不打包不上传。**①今天页：「加课」标签只显示「加课」（去中点/名字）、正常不显示「正常上课」；周次徽标仅「第 N 周」不追加假期名；假期/学期状态改到原加课胶囊位置（学期中/具体假期名/加课）；未开学时周次位置灰色「未开学」；今天课程全部结束后主页改显示明天课程；停课/调课后原课次不再在日历与主页显示；②考试新增「考试类型」（内置半期考试/期末考试，设置页管理自定义类型，考试弹窗可选）；③默认假期只按最后一场「期末考试」结束（+2h）到下一学期第一周周一，半期/月考/自定义不计入，用户覆盖仍优先；④假期期间今天页显示假期名称 + 已开始/还剩天数；⑤调休与补课/加课支持一次设置多天（多选日期/日期区间/多条记录，可编辑/删除），日历与首页联动显示黄色；后端补 004 考试类型迁移、假期过滤与多天辅助测试。前端 `ctx_5303b41ed300` 与后端 `ctx_6ab1fa5d839c` 并行实现中；完成后快速冒烟、合并本地 main、更新累计预览与截图交主人再次验收；验收前不打包不上传。
- **下拉/时间选择器圆形胶囊透明玻璃修订已完成并合并本地 main（待主人再次验收，未打包未上传）**：新建 `src/components/ui/GlassTimePicker.tsx`（portal 弹层、视口 clamp、时 00–23 / 分 00–59 两列圆形 34px 选项、自动居中滚动、可选清除与确定、方向键/Escape/外点关闭），替换 `CreateTodoModal`（普通/批量起止时间）与 `SettingsPage`（假期开始时间、12 节作息起止时间）全部 5 处原生 `input[type=time]`，全局无残留；复核 `GlassSelect` 选项 999px 胶囊、`GlassDatePicker` 日格圆形、底部链接胶囊，均无方形黑框/方角高亮；总控自测 `npm run build`、domain、phase34 4/4、calendar 4/4、PDF 5/5 通过；Orca 浏览器快速冒烟：新建待办弹窗内时间选择器为透明液态玻璃两列时/分，悬停/选中为圆形透明玻璃（08/30 选中圆），无方形黑框，0 控制台错误；截图 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\r7-timepicker-light-1280x800.png`、`r7-todo-modal-light-1280x800.png`。预览 `http://127.0.0.1:4310/` 已更新。**验收通过后立即最终打包并推送 GitHub 交付安装包；验收前不打包不上传。**
- **主人追加修订已完成并合并本地 main（待主人再次验收，未打包未上传）**：前端 `8f0da5f` 完成——①今天页纪念日计时卡片（名称、已过/还剩友好天数、每年重复、自动刷新、空状态与「前往设置」、与设置/日历联动）；②短假状态显示「第 N 周 · 假期名」（法定节假日/调休；寒暑假保持假期名）；③新建待办弹窗内普通/批量滑块与批量模式（起止日期、全部/单周/双周以开始周为第 1 单周、每周几多选、全天/时间段、生成数量预览、沿用分组/ConflictDialog/持久化，示例区间双周周三为 26 条；编辑仅普通模式）；④删除内容区顶部页面标题与学期下拉，内容直接开始；⑤所有切换当前学期、编辑学期名称/首周周一/总周数、导入课表入口统一到设置页（移除日历页导入按钮），保存持久化并刷新保留。总控自测 build/domain/phase34 4/4/pdf 5/5/calendar 4/4 通过；Orca 浏览器快速冒烟通过（今天页无顶部标题与学期下拉、设置页学期切换/编辑+纪念日管理可添加「校庆 12-28」并在今天页显示已过 364 天/还剩 1 天、新建待办有普通/批量滑块与批量四设置、0 控制台错误）；预览 `http://127.0.0.1:4310/` 与截图 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`（r6-today-anniversary-light、r6-settings-semester-anniv-light、r6-todo-batch-modal-light 等）已更新。**验收通过后立即最终打包并推送 GitHub 交付安装包；验收前不打包不上传。**
- **新一轮界面修订 + 假期/农历/节假日/纪念日/调休功能已完成并合并本地 main（待主人再次验收，未打包未上传）**：前端 b339d70 + 后端 f322a69（会议合并后本地 main `0e5d893` 起，含看板提交）：暗黑玻璃通透化、学期下拉胶囊化统一、下拉选项胶囊/日期日格圆形、12 节作息时间完整显示、日历月周日切换 0px 跳动；新增 `lunar-typescript@1.9.0` 农历/法定节假日显示、寒暑假默认推算（最后考试开始+2h = 假期开始，下一学期首周周一 = 假期结束；2027春季当前默认 2027-01-12 10:30 至 2027-03-13）与用户覆盖、具体假期名替代「未开学」、纪念日管理、日历四色（上课蓝/假期绿/考试与加课黄/未导入红）、首页「设置调休」弹窗管理调休与加课（含按星期套课）；后端新增迁移 003（假期覆盖/纪念日/调休加课表）与领域辅助测试。总控自测 `npm run build`、`node tests/domain.mjs`、`phase34 4/4`、`pdf 5/5`、`calendar 4/4`、`cargo check` 全部通过；Orca 浏览器快速冒烟：今天页显示「寒假」+ 农历冬月十九 + 红色示例标签 + 设置调休按钮，日历月视图显示农历（冬月/初二…）、黄色考试标签（考·大学英语/高等数学/大学物理）、绿色节日/假期；设置页寒暑假设置/纪念日管理/12 节作息完整显示（08:00–08:45 等）；设置调休弹窗正常；控制台 0 错误。累计预览 `http://127.0.0.1:4310/` 已更新，关键截图 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`（r5-today-light、r5-calendar-month-light、r5-calendar-week-light、r5-settings-vacation-light、r5-settings-anniversary-light、r5-adjust-days-modal-light 等）。**验收通过后立即执行最终 Tauri 构建、Inno Setup 打包并推送 GitHub 与交付安装包；验收前不打包不上传。**
- **首页 mockCourses 标签已按主人最新要求改红色系**：`dataSource==='domain-mock'` 标签改为红色液态玻璃胶囊 + 文案「暂时接入 mockCourses · 未导入课表 · 仅供展示」（浅色 5.14:1、深色 6.22:1），`imported` 的「已导入课表」保持不变；已合并本地 main（`c17dff9` Merge 后看板提交），预览 `http://127.0.0.1:4310/` 已更新（当前为未导入示例状态可直接看到红色标签），截图 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\today-mock-badge-light-1280x800.png`、`today-mock-badge-dark-1280x800.png`。**仍不打包不上传，待主人验收后立即执行最终 Tauri 构建、Inno Setup 打包并推送交付。**
- **界面修订已完成并合并本地 main（尚未推送 GitHub，待主人再次验收）**：原前端 97e2117 完成 iOS 27 式透明液态玻璃修订——分段滑块/主题切换/待办分组滑块改为高透玻璃胶囊 + 柔和边缘高光 + 轻微阴影、无粗蓝描边；开关 `.glass-switch` 改为透明玻璃胶囊（开启为钴蓝玻璃渐变、关闭为透明玻璃）；桌面侧栏与移动底栏导航改为浮动透明液态玻璃胶囊 + `layoutId` 液态玻璃透镜指示器平滑滑动、带轻微拉伸/回弹（framer-motion spring，可打断）、选中图标钴蓝并轻微弹性放大、未选中次级灰，减少动态效果下停用动画；焦点环改为柔和可见样式；首页「已接入 mockCourses」/设置页数据源标签按主人撤销保持原样未改。总控自测 build/domain/phase34 4/4/pdf 5/5 通过；Orca 浏览器快速冒烟：真实 PDF 2026-2027-1 导入成功（覆盖导入 20 门）、浅/深色桌面与 390px 移动底栏、主题/分组滑块、开关均正常，控制台 0 错误；预览 `http://127.0.0.1:4310/` 已更新，关键截图在 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`（新增 settings-glass-light、todos-glass-light、mobile-calendar/today-light-390x844、calendar-week-light、today-dark 等）。
- **阶段 6 实际打包**：Rust 工具链、MSVC、WebView2、Inno Setup 6 与脚本均已就绪，待主人验收预览通过后立即执行。
- 已知非阻断打磨项（后续阶段处理）：阶段二/三后续待办（前端 SQLite 持久化与 capability、mockComponents/mockSessions 进一步接入、全天待办参与冲突检测、全局提醒设置表、深色侧栏浅色胶囊 5.38:1、Toast 重试提示等）。
