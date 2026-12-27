# 课迹（CourseTodo）· 最终交付报告

> 生成日期：2026-12-27（Asia/Shanghai）
> 仓库：`https://github.com/rwin11new-del/CourseTodo`（私有）
> 技术栈：Tauri 2（Rust）+ React 18 + TypeScript + Vite 6 + SQLite（tauri-plugin-sql）+ Inno Setup 6
> 交付版本：应用 0.1.0；GitHub Release `v1.0.0`

## 一、最终交付物

| 项目 | 值 |
|---|---|
| 安装包文件名 | `CourseTodo-Setup-0.1.0.exe` |
| 本地完整路径 | `E:\project for Orca git\CourseTodo\installer\output\CourseTodo-Setup-0.1.0.exe` |
| 大小 | 24,484,705 字节（约 23.35 MB） |
| SHA256 | `F9C06432EA27585E47BF6EAF5630DC5788ABC18A8B9F725E671CAD8AC8CD5E20` |
| 构建时间 | 2026-12-27 22:01:47 |
| 主程序 | `src-tauri\target\release\course-todo.exe`（13,951,488 字节，release，`--features tauri/custom-protocol` 内嵌最新前端 `dist/`） |
| GitHub 仓库 | `https://github.com/rwin11new-del/CourseTodo`（main） |
| GitHub Release | `https://github.com/rwin11new-del/CourseTodo/releases/tag/v1.0.0` |
| Release 资产 | `https://github.com/rwin11new-del/CourseTodo/releases/download/v1.0.0/CourseTodo-Setup-0.1.0.exe` |

安装包当前未做 Authenticode 代码签名（`SETUP_SIG=NotSigned`），Windows SmartScreen 可能提示“未知发布者”；功能不受影响。

## 二、安装包与依赖策略（Inno Setup 6，`installer/course-todo.iss` + `installer/build.ps1`）

- 安装向导：`DefaultDirName={autopf}\课迹`，`DisableDirPage=no`，用户可在向导中选择安装路径；`PrivilegesRequired=admin`、`ArchitecturesAllowed=x64compatible`、`MinVersion=10.0.17763`；中文向导文案覆盖；安装完成后可勾选启动课迹。
- 快捷方式与卸载：创建开始菜单快捷方式 `{commonprograms}\课迹`；可选任务创建桌面快捷方式 `{commondesktop}\课迹`（默认不勾选）；`UninstallDisplayIcon={app}\course-todo.exe`；卸载保留 AppData 中的数据库与设置。
- 依赖自动检测/安装（`[Code] PrepareToInstall`，在安装前检查；失败会中止并给出下载地址与原因，3010 重启码会提示重启）：
  - **Visual C++ 2015–2022 x64 运行库**：检查 `HKLM64/HKLM32` `SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64` 的 `Installed=1`；已存在则跳过；缺失时运行随包 `installer/redist/vc_redist.x64.exe`（14.52.37029.0，来自本机 MSVC 14.52.37025 Redist，Authenticode 校验 `Valid`，签发者 `CN=Microsoft Corporation, O=Microsoft Corporation, L=Redmond, S=Washington, C=US`），参数 `/install /quiet /norestart`，随后复检注册表。
  - **WebView2 Runtime**：检查 `HKLM32/HKLM64/HKCU32/HKCU64` 的 `SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}` 的 `pv` 非空且非 `0.0.0.0`；已存在（本机 159）则跳过；缺失时从微软官方链接 `https://go.microsoft.com/fwlink/p/?LinkId=2124703` 下载 Evergreen Bootstrapper，先校验 Microsoft Authenticode 签名后以 `/silent /install` 安装并复检注册表。
- 离线说明：本次尝试 `-Offline` 时微软 WebView2/VC 下载网络被限速（约 300 B/s，预计 20h+），故取消离线下载并改为随包内置本地签名的 VC++ 运行时 + WebView2 安装时在线引导下载；在无网络且未安装 WebView2 的机器上安装会失败并提示手动安装链接。
- 构建脚本改进：`installer/build.ps1` 在 `npm ci` 因运行中的 Vite 预览/开发服务锁定 `esbuild.exe` 失败时自动回退 `npm install --no-audit --no-fund`，避免 Windows 上打包中断。

## 三、GitHub 推送与 Release

- 推送：`git push origin main` 由 `da1bb6f` 推送至 `4de3112`（随后本报告与看板提交亦推送）；推送后 `git fetch` 确认本地 `HEAD` 与 `origin/main` 一致。仓库仅保留 `main` 分支。
- Release：创建 `v1.0.0`（标题「课迹 v1.0.0」）并上传安装包 `CourseTodo-Setup-0.1.0.exe` 作为资产。

## 四、功能清单（全部已实现并保留）

1. **页面与设计系统**：今天 / 日历 / 待办 / 统计 / 设置 5 页；苹果式透明液态玻璃（深色模式高透、低雾化、层次清晰）、液态玻璃分段滑块/开关/导航滑动透镜动画、弹簧动效、樱花鼠标拖尾、聚焦软环、深浅主题与比例自适应、减少动态效果降级；桌面侧栏可折叠为 72px 窄图标栏/恢复（`course-todo.nav-ui.v1` 持久化），390px 移动底栏隐藏/恢复浮动按钮；内容区顶部页面标题与学期下拉已移除；首页 `domain-mock` 红色玻璃提示标签「暂时接入 mockCourses · 未导入课表 · 仅供展示」（浅色 5.14:1 / 深色 6.22:1），导入后显示绿色「已导入课表」。
2. **课表 PDF 导入**：按坐标解析真实教务 PDF（三份样本课程/固定/无固定/课次 24/22/2/226、20/18/2/122、28/25/3/178，0 警告）；导入预览确认、单课编辑、首周周一强制校验、重复导入幂等覆盖、localStorage 持久化与修复提示。
3. **今天页**：未开学/周次徽标（仅「第 N 周」，未开学灰色「未开学」）、日期+农历、统一状态胶囊（学期中 / 具体假期名 / 加课 / 调休）、假期已放假与还剩天数、明天课程切换（今日课程全部结束后显示明日课程）、考试信息（按时间排序、最近一场放大倒计时）、考试类型（内置半期考试/期末考试 + 设置页自定义类型管理）、纪念日计时卡片（已过/还剩，30s/定时自动刷新）、假期倒计时与即将到来的假期列表（寒暑假/设置假期+未来 365 天法定节假日，最近/进行中优先，30s 自动刷新，空状态）、今日待办与 24h 节次表镜、设置调休/加课弹窗、开始专注。
4. **日历**：周/月/日视图与加减周月日切换（scrollbar-gutter 零跳动）；农历+公历、法定节假日（元旦、除夕、春节、清明节、劳动节、端午节、中秋节、国庆节）；寒暑假/节假日/考试/加课/调休四色（正常上课蓝、假期/节假日绿、考试与加课/调休黄/琥珀、未导入课表红），日历与首页联动；无固定时段课程分区；单次课详情支持调课/停课/补课/恢复且原课次隐藏、仅新调课时间显示；课程调整持久化。
5. **假期与假期倒计时规则**：最后一门「期末考试」结束（开始时间 +2 小时估算）为假期开始锚点；下一学期第一周周一为结束锚点；半期/月考/自定义考试不计入；无考试且无预计输入时寒暑假不可用（不入倒计时/不显示假期名）；无下学期且无预计结束时无结束日期（显示 `YYYY/MM/DD 起`，不显示剩余天数，不臆测 +60 天）；设置页「寒暑假设置」支持假期名称、开始时间、寒暑假预计开始/结束日期（均选填、可清空/恢复默认）；使用预计日期显示小字「预计」；预计日期与对应锚点仅比较年月日同日时自动去「预计」；不同时弹出液态玻璃选择弹窗（以考试结束时间为准 / 以下一学期开学时间为准 / 稍后决定），按所选确定起止并去「预计」，`resolution`+`resolutionSignature` 持久化避免反复弹窗。
6. **待办**：分组、全天/时段、冲突弹窗（确认仍保存/取消保留草稿）、完成/编辑/删除、筛选；新建待办弹窗内「普通/批量」滑块，批量模式支持起止日期、全部/单周/双周（开始日期所在自然周为第 1 单周）、每周几多选、全天开关与时间段、实时生成数量预览（示例 2026-01-01 至 2027-01-01 双周每周三 13:00-15:00 = 26 条）、逐条冲突检测与 ConflictDialog、批量写入与持久化；编辑仅普通模式。
7. **调休与补课/加课**：首页「设置调休」弹窗支持一次添加多天（日期区间/按星期筛选/多条记录），列表逐条编辑与删除，持久化；调休日隐藏常规课、加课按星期套课；日历与首页统一黄色/琥珀色联动；调休/补课多天辅助（后端 `expandAdjustDayRange`）。
8. **统计**：按学期/周次统计（应到/实到/学时、课程占比、无固定时段课程等）。
9. **设置**：课表导入 PDF；外观与学期（主题自动/日光/暗夜、当前学期切换、学期名称/首周周一/总周数编辑并持久化，所有切换/修改学期与课表入口均收拢到设置）；提醒与桌面常驻（课前/待办提前分钟、立即检查、系统托盘常驻、开机自启）；考试类型管理；寒暑假设置；纪念日管理；12 节作息时间完整显示与自定义（自定义液态玻璃时间选择器 `GlassTimePicker`，替换全部原生 `input[type=time]`，两列时/分圆形/胶囊透明玻璃选项）；数据源与恢复默认等。
10. **原生桌面能力**：SQLite 插件与迁移 001–005（课程/考试/考试类型/假期覆盖/纪念日/调休加课/假期预计日期）；`set_autostart`、`set_tray_resident`、`send_desktop_notification` 命令；窗口关闭按托盘常驻隐藏/退出；系统托盘（显示/退出菜单）；30 秒提醒检查（全天待办 09:00 提醒、同项同日仅提醒一次）。
11. **下拉/选择交互**：`GlassSelect` 999px 胶囊选项、`GlassDatePicker` 圆形日格与胶囊底部链接、`GlassTimePicker` 圆形时/分选项，均为透明液态玻璃 hover/selected，无方形黑框/方角高亮。

## 五、测试与验证记录

- **构建**：`npm run build`（`tsc --noEmit && vite build`）通过；`cargo build --release --manifest-path src-tauri/Cargo.toml --features tauri/custom-protocol` 通过（39.76s）；ISCC 编译 `Successful compile`。
- **自动测试**（均在最终 main 4de3112 上通过）：
  - `node tests/domain.mjs`：通过（含 SQLite 内存库 001–005 迁移与旧记录升级）。
  - `node tests/phase34.test.mjs`：4/4 通过。
  - `node tests/pdf.test.mjs`：5/5 通过（三份真实教务 PDF，fixtures 仅本地 `fixtures-private/`，gitignored）。
  - `node tests/calendar.test.mjs`：7/7 通过（含迁移 005、无考试/无下学期规则、预计标签、同日确认、冲突选择与签名）。
  - `tsc --noEmit`、`cargo check --manifest-path src-tauri/Cargo.toml`：通过。
- **浏览器端到端快速冒烟与 5 场景验证**（Orca 浏览器 1280×800 浅色，累计预览 `http://127.0.0.1:4310/`，0 控制台错误）：
  - 假期规则 A–E：A 无期末考试且无预计 → 不显示寒暑假条目（页面无「寒假」）；B 有期末无下学期 → 寒假卡片「还剩 15 天 12 小时 / 2027/01/12 起」（无结束日期/剩余天数）；C 手动预计 2027/01/05–2027/02/20 → 显示「预计」标签与输入日期；D 预计 2027/01/12–2028/02/28 与锚点同日 → 无弹窗、无「预计」；E 预计 2027/01/05–2028/02/20 与锚点不同 → 弹出选择弹窗，选择「以下一学期开学时间为准」后保存 resolution/signature、去「预计」、刷新不再弹窗。
  - 此前各轮已验证：真实 PDF 导入（2026-2027-1，20 门覆盖导入）、设置页学期切换/编辑与刷新保留、纪念日添加与首页计时、批量模式弹窗、时间选择器两列圆形玻璃选项、寒暑假设置、考试类型管理、导航折叠、假期倒计时列表、深色/390px 移动端布局等。
- **关键截图与证据**：
  - 最终轮截图：`C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\r10-*`（conflict-modal-both-anchors、holiday-estimated、holiday-default-no-end、holiday-confirmed-anchor-match、holiday-resolved-next-semester、holiday-no-exam、settings-vacation-prediction 等）。
  - 历史截图：`C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`（r5–r9、today/todos/settings 深浅、移动端等）、`C:\Users\Qwaoyin\Desktop\课迹阶段二预览\`。
  - 文档与审查证据：`memory/plan.md`、`memory/board.md`、`memory/phase1-report.md`、`memory/phase34-report.md`、`memory/evidence/phase1/review-phase1-*.md`。
- **简化验收记录**：按主人 2026-12-27 流程，每阶段 1 次快速只读功能测试（Copilot）+ 1 次轻量盲审（Copilot，只报阻断），跳过极端边界/像素对比度/多比例矩阵；测试 B 固定 Copilot，Opus 历史报告全部作废。阶段一/二双盲与盲审原始报告见 `memory/evidence/phase1/` 与看板历史。

## 六、工作树与分支清理

- 已用 `git worktree remove --force` 清理 `phase2-data`、`phase2-review2`、`phase34-data`、`phase34-review`、`phase34-ui`；`git worktree prune` 后仅保留主仓库 `E:/project for Orca git/CourseTodo`（main）。
- 已删除本地分支 `phase1-candidate`、`phase2-candidate`、`rwin11new-del/phase2-data`、`rwin11new-del/phase2-review2`、`rwin11new-del/phase34-data`、`rwin11new-del/phase34-review`、`rwin11new-del/phase34-ui`；仓库仅 main 分支。
- 保留主仓库源码、`memory/` 证据、`tests/` 测试、`installer/` 脚本与输出（`installer/output/`、`installer/redist/` 已 gitignore）、`fixtures-private/` 本地 PDF 样本（未提交）。

## 七、未测项与遗留说明

1. **安装包与卸载的实际运行未在本机执行**：当前会话非管理员，Inno Setup 安装需要 UAC 提权；未做静默安装/卸载、快捷方式创建、干净机 VC++/WebView2 缺失补装实测。已通过 ISCC 编译验证、VC++ 随包与 Microsoft 签名校验、脚本逻辑审查。
2. **WebView2 离线包未内置**：需联网下载官方引导（已校验 Microsoft 签名）；无网络且缺 WebView2 的机器会安装失败并提示手动安装链接。VC++ 已随包内置。
3. **原生桌面运行态未长时实测**：Windows 系统通知实际弹出、托盘常驻/菜单、开机自启注册、窗口关闭隐藏到托盘、旧版 SQLite 数据库实库升级（迁移 003–005）已在代码/内存测试覆盖，但未在真实 Windows 桌面完整回归。
4. **安装包未代码签名**：无 Authenticode 证书，SmartScreen 可能提示未知发布者。
5. **非阻断遗留项**（不影响核心交付）：前端仍主要使用 localStorage 持久化（SQLite 为原生数据入口预留）；原 mock/未导入示例数据已在 R11 修订中全部移除（见第八节，待主人验收）；WebView2 Runtime 实际安装耗时与静默重启行为未测；深色模式若干次级文本对比度与非核心页面细节可继续打磨。
6. **模型/工具依据**：本项目按主人指定分工——总控 DeepSeek Flash 只改 memory/ 与合并；前端 Antigravity · Gemini Helium（`phase34-ui`）；后端 Codex · GPT-6.3-Astra（`phase34-data`）；测试/盲审 Copilot 独立会话（禁用 Opus）；最终打包由总控在主仓库执行。

## 八、R11 验收修订（2026-12-27 晚，待主人验收；未重新打包、未推送 GitHub）

> 主人要求：清空全部示例/演示数据、统一红底「未导入课表」胶囊与空状态导入引导、导入真实 PDF 后既有功能保持；追加「删除课表」「删除所有待办」「删除所有考试」二次确认清空；追加基于导航栏 `PrismMark` 生成应用 Logo 并接入 Tauri/favicon/品牌标识/安装包图标。以上均已合并本地 main，未执行 Tauri/Inno 重新打包、未 push。

### 合并记录

- Logo 分支 `rwin11new-del/r11-logo`：`448aefa`（Antigravity · Gemini Helium）→ 主仓库合并提交 `43bc834`。
- 清空示例数据与删除控件分支 `rwin11new-del/r11-clean-mock`：`9943208`（Antigravity · Gemini Helium）→ 主仓库合并提交 `e5d5593`。
- 本报告与 `memory/board.md` 更新随后提交到本地 main；工作树 `r11-logo`、`r11-clean-mock` 与临时分支已清理（仅保留主仓库 main）。

### 改动内容

1. **删除全部示例/演示数据**：删除 `src/domain/mock.ts`（`mockCourses` 等全部 mock 导出）与 `src/data/fallbackPreview.ts`（示例学期/课程/待办/考试）；`previewAdapter` 初始返回空；`App` 初始 `semesters/courses/todos/exams` 全为空；`loadStoredTimetable/Todos/Exams` 在无存储、损坏或无有效数据时重置为空并去示例化提示，有效存量用户数据保留；`pdfImport.ts` 移除 `fallback-sample` 示例解析（仅走真实 `src/domain/pdfParser.ts`）；`ExamsSection` 移除「恢复示例」按钮；`ImportPreviewModal` 去除示例解析文案；`tests/domain.mjs` 改用测试内 fixture。
2. **红底「未导入课表」与空状态**：新增 `.tag-pill-unimported` 红底白字胶囊（浅色渐变 #cf222e→#b91c1c 对比度 5.36:1；深色 #dc2626→#b91c1c 对比度 4.83:1），今天页/日历页/统计页未导入时显示该胶囊与空状态 `PdfImportButton` 导入引导（可前往设置）；日历未导入时不渲染空课表网格；设置页无学期安全显示空态引导；设置页数据源仅显示「尚未导入课表」/「已导入课表（本地存储）」，不再出现 `src/domain/mock.ts`、`暂时接入 mockCourses · 未导入课表 · 仅供展示`、`已接入 mockCourses` 等示例来源。
3. **删除课表（设置页课表管理区）**：按学期「删除课表」与「删除全部课表」，均使用液态玻璃二次确认弹窗（`ConfirmDeleteTimetableModal` + `InPlaceModal`），明确告知将移除该学期/全部学期课程及关联调课/停课/补课（`SessionOverride`）记录且不可撤销，并说明纪念日、假期设置、调休、待办、考试、提醒等不受影响；确认后清理对应 `SessionOverride`（`courseId`/`extraCourseIds`）并持久化，无剩余学期时回到红底「未导入课表」空状态，刷新不重灌示例；删除单个学期后如仍有其他学期自动切到剩余第一个学期。
4. **删除所有待办 / 删除所有考试（设置页对应管理区）**：新增「待办管理」「考试信息管理」卡片与清空按钮（数量为 0 时禁用），各自二次确认弹窗（`ConfirmClearDataModal` + `InPlaceModal`）提示不可撤销与保留项；删除所有待办清空各分组及批量待办、清理 `|todo|` 提醒去重键与草稿/冲突状态并保留分组名称；删除所有考试清空考试记录并关闭相关弹窗，保留内置/自定义考试类型；两者均保留课表、纪念日、假期设置、调休、提醒等其他数据并持久化。
5. **应用 Logo 生成与接入**：基于 `PrismMark` 造型制作液态玻璃钴蓝/薄荷渐变圆角图标（透明圆角外背景、白色三角棱镜 mark），输出 `src-tauri/icons/icon.svg`、`32x32.png`、`48x48.png`、`128x128.png`、`128x128@2x.png`、`256x256.png`、`512x512.png`、`1024x1024.png`、`icon.png`（1024）、`icon.ico`（16/24/32/48/64/128/256 七帧）；`public/` 新增 `favicon.ico`（16/32/48）、`favicon-16x16.png`、`favicon-32x32.png`、`apple-touch-icon.png`、`brand-logo.png`（512）；`index.html` 增加 favicon/apple-touch-icon 链接；`src-tauri/tauri.conf.json` `bundle.icon` 更新为标准图标集；`AppShell` 左上角品牌标识与 `PrismSplash` 统一使用 `brand-logo.png`；`installer/course-todo.iss` 的 `SetupIconFile=..\src-tauri\icons\icon.ico` 指向新图标（本次未重新打包，后续打包自动使用）。

### 总控验证与证据

- `npm run build`（`tsc --noEmit && vite build`）通过；`dist/` 已包含新 favicon 与 `brand-logo.png`；`node tests/domain.mjs` 通过；`node --test tests/phase34.test.mjs tests/calendar.test.mjs tests/pdf.test.mjs` 16/16 通过（含三份真实 PDF 5/5）；`git diff --check` 通过；`src/` 残留 grep 仅剩系统默认分组 `DEFAULT_FALLBACK_GROUP`，无 mock/示例数据与文案。
- 累计预览 `http://127.0.0.1:4310/` 已更新为最新 `dist`：Playwright 实机 155 项检查全过，0 控制台/页面错误；覆盖首次空状态（无示例课程/学期/待办/考试、localStorage 仅主题与导航状态）、今天/日历/统计红底「未导入课表」+ 导入引导、深浅/390px 对比度与无横向溢出、设置页数据源/空态、导航折叠、12 节作息与玻璃时间选择器、纪念日/自定义考试类型/待办/考试/调休弹窗、真实 PDF（2026-2027-1）20 门导入与日历/统计真实课程显示、刷新持久化、按学期/全部删除课表、删除所有待办/考试及保留数据、favicon/Logo HTTP 200 与界面加载。
- 关键截图（17 张，保存于 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`）：`r11-today-empty-light-1280x800.png`、`r11-today-empty-dark-1280x800.png`、`r11-today-empty-mobile-light-390x844.png`、`r11-calendar-empty-light-1280x800.png`、`r11-stats-empty-light-1280x800.png`、`r11-settings-empty-light-1280x800.png`、`r11-today-empty-with-manual-items-light-1280x800.png`、`r11-import-preview-light-1280x800.png`、`r11-today-imported-light-1280x800.png`、`r11-calendar-imported-light-1280x800.png`、`r11-stats-imported-light-1280x800.png`、`r11-settings-imported-light-1280x800.png`、`r11-settings-clear-controls-light-1280x800.png`、`r11-confirm-delete-timetable-light-1280x800.png`、`r11-confirm-clear-todos-light-1280x800.png`、`r11-confirm-clear-exams-light-1280x800.png`、`r11-today-after-delete-timetable-light-1280x800.png`。
- **待主人验收**；验收通过后再执行 Tauri 构建、Inno Setup 重新打包（将自动使用新 Logo 与新前端）并推送 GitHub 新提交与安装包。

## 九、R12 验收修订（2026-12-27 晚，待主人验收；未重新打包、未推送 GitHub）

> 主人本轮要求：把「删除所有」类功能合并到同一个窗口（设置页单一入口 + 分段滑块选择 + 二次确认，保留按学期/单条删除）；主页「假期倒计时」列表项可点击查看详情并提供「删除本假期通知」（持久化隐藏、可恢复）；主页「今日待办」可点击查看详情并删除；追加将待办显示到日历月/周/日视图（与课程/考试/加课协调排版不重叠、可点击查询/修改/删除并全端同步），且待办使用与课程蓝/假期绿/考试黄/未导入红明显区分的独立配色（深浅主题可读、全天与时段可辨、图例/标签/详情一致）。以上均已合并本地 main，未执行 Tauri/Inno 重新打包、未 push。

### 合并记录

- 前端分支 `rwin11new-del/r12-unified-clear-holiday-todo`：`3489d7f`（R12 功能）+ `3096787`（显式空课表刷新去除异常修复横幅）→ 主仓库合并提交 `00277ab`、`ea9aa6f`（Antigravity · Gemini Helium，基于本地 main 6880cfc 包含 R11）。
- 本报告与 `memory/board.md` 更新随后提交到本地 main；工作树 `r12-unified-clear-holiday-todo` 与临时分支已清理（仅保留主仓库 main）。

### 改动内容

1. **设置页统一「清空 / 删除全部数据」窗口**：新增 `ClearAllDataModal.tsx`（`InPlaceModal` + `SegmentedDroplet`），设置页新增唯一「数据清理」面板与入口按钮；弹窗内滑块切换 `课表` / `待办` / `考试`（带实时数量与统计卡片、范围说明与保留项说明，空版块禁用并提示），点击下一步后在同窗口进入「再次确认」视图（返回/取消/确认删除），只有最终确认才清空所选版块并持久化：课表清空 semesters/courses/overrides 并回到红底空状态、待办清空全部待办并清理 `|todo|` 提醒去重键与草稿/冲突状态（保留分组名）、考试清空全部考试（保留内置/自定义考试类型），其他数据均保留；移除原分散的「删除全部课表」「待办管理」「考试信息管理」全量删除按钮/卡片；保留按学期「删除课表」「删除当前课表」及单条删除位置与功能。`src/data/timetable.ts` 识别显式空存储（`semesters: []`、`courses: []`）为正常空状态，刷新不再显示「本地课表数据已重置为空…」异常横幅（畸形/非空无效数据提示保留）。
2. **今天页假期倒计时详情/隐藏/恢复**：`UpcomingHolidaysSection` 主卡与紧凑卡改为可点击 button；新增 `HolidayDetailModal.tsx` 展示名称、来源类型（寒暑假/法定节假日）、开始/结束日期、日期范围、开始时间、进行中/倒计时、预计/已确定状态及隐藏说明；「删除本假期通知」把条目元信息写入 `CalendarExtrasState.hiddenHolidayNotices` 并持久化（旧数据兼容/校验去重），`getUpcomingHolidays` 支持隐藏 id 过滤并保持进行中优先/开始日期升序与 30s 自动刷新；仅隐藏列表通知，不影响其他假期、日历显示、假期设置与纪念日；法定节假日与系统寒暑假均可隐藏；设置页新增「已隐藏的假期通知」面板（名称/来源/日期范围），支持单项恢复与「恢复全部」。
3. **今天页今日待办详情/删除/编辑**：`TodayPage` 待办行拆分为独立完成 checkbox（`stopPropagation`，不误开详情）与可点击详情触发按钮；新增 `TodoDetailModal.tsx`（标题、分组、日期、全天/起止时间、备注、完成状态与完成时间），支持「编辑待办」（复用 `CreateTodoModal` 与 `ConflictDialog`）与「删除待办」（同弹窗二次确认不可恢复，确认后调用现有持久化删除并同步今天页/待办页/日历，保留撤销 toast）。
4. **日历月/周/日视图展示待办 + 独立紫罗兰配色**：`CalendarPage` 按日期收集待办（未完成优先、全天优先、时段按开始时间排序）；周视图在节次网格上方增加独立「待办」轨道（全天左条实心/时段细框、显示标题与全天/开始时间），与课程块及待办之间零重叠；月视图每格显示最多 2 条待办标签（优先未完成/全天）+「+N 条待办」，点击待办 `stopPropagation` 不误切日视图；日视图在课程下方显示独立待办卡片（标题/分组/状态/备注/时段）；日历工具栏新增颜色语义图例（课程蓝/假期绿/考试加课调休黄/待办紫/纪念日）；`tokens.css` 新增独立 `--todo-*` 紫罗兰配色（浅色 `--todo-dot #7c3aed`/`--todo-ink #4c1d95`，深色 `--todo-dot #c4b5fd`/`--todo-ink #ede9fe`），与课程蓝/假期绿/考试黄/未导入红和纪念日区分，并区分全天/时段/已完成态。点击月/周/日待办均可打开 `TodoDetailModal` 查看、编辑（复用现有编辑与冲突确认：取消返回保留草稿、确认仍保存，编辑排除自身）或删除，修改/删除后同步今天页、待办页、日历与 localStorage；保留分组增删改、批量模式、全天/时段、完成切换、冲突弹窗等全部既有待办功能。

### 总控验证与证据

- `npm run build`（`tsc --noEmit && vite build`）通过；`node tests/domain.mjs` 通过；`node --test tests/phase34.test.mjs tests/calendar.test.mjs tests/pdf.test.mjs` 16/16 通过（含三份真实 PDF 5/5）；`git diff --check` 通过。
- 累计预览 `http://127.0.0.1:4310/` 已更新为最新 `dist`：Playwright 实机 77 项检查全过，0 控制台/页面错误；覆盖统一清空弹窗（空态禁用、滑块数量、二次确认返回/取消、分别清空课表/待办/考试且保留其他数据、按学期删除仍在原处、显式空课表刷新无异常横幅）、假期主卡/紧凑卡详情、隐藏法定节假日与寒暑假、刷新保持、设置单项/全部恢复、今天待办详情/勾选不误触/删除确认/同步待办页/持久化、日历周视图待办轨道与课程块零重叠、月视图待办标签不误切日视图、日视图课程+待办、待办编辑与冲突弹窗取消留草稿/确认保存、日历删除同步、深浅主题紫罗兰配色、390px/1280 无横向溢出。
- 关键截图（12 张，保存于 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`）：`r12-clear-modal-empty-light-1280x800.png`、`r12-clear-modal-select-light-1280x800.png`、`r12-clear-modal-confirm-light-1280x800.png`、`r12-holiday-detail-light-1280x800.png`、`r12-todo-detail-light-1280x800.png`、`r12-calendar-week-light-1280x800.png`、`r12-calendar-week-dark-1280x800.png`、`r12-calendar-month-light-1280x800.png`、`r12-calendar-day-light-1280x800.png`、`r12-settings-data-cleanup-light-1280x800.png`、`r12-settings-hidden-holidays-light-1280x800.png`、`r12-today-after-unified-clear-light-1280x800.png`。
- **待主人验收**；验收通过后再执行 Tauri 构建、Inno Setup 重新打包并推送 GitHub 新提交与安装包。

## 十、R13 大轮：Excel 考试导入 / 考试与日历主页交互 / 基础版与高级版双版本（待主人验收；未最终打包、未推送 GitHub）

> 主人本轮要求：Excel 导入考试（模板 `2026-2027_1.xlsx`，字段解析、学年+学期+课程代码去重、新增/跳过/无效提示、考试扩展截止时间/座位号）；导航新增「考试」栏；考试结束变灰置底、全部结束清空主页展示（考试栏/日历保留历史）；考试/待办按日期时段直接排入日历且不重叠；主页考试/待办只读详情 +「前往日历修改」跳转日历高亮，仅在日历/考试栏改删；主页移除呼吸/专注/24h 节律；基础版（全部核心功能，无自定义项目）验收后构建安装包并推送公开 GitHub；高级版本地文件夹包含自定义主页布局、公开 JSON 插件模板系统（示例模板）+ 自定义导航，高级版不上传 GitHub。主人后续补充：GitHub 仓库已改 public，必须确保基础版推送内容不含高级版自定义功能代码与敏感信息；模型保持后端 Codex · GPT-6.3-Astra、前端 Antigravity · Gemini Helium、总控 DeepSeek-V4.1-Flash、测试 Copilot 禁用 Opus。

### 合并与版本隔离记录

- 数据/后端：`c0aa932`（Codex · GPT-6.3-Astra）→ main 合并 `c2cd848`：`src/domain/types.ts` Exam 扩展（`endTime/deadlineDate/deadlineTime/seatNumber/academicYear/term/courseCode/examName/campus/note/classInfo/college/examMode/retakeFlag` 可选字段）、`src/domain/exams.ts` 校验与保留、新增 `src-tauri/migrations/006_exam_extended_fields.sql` 与 `src-tauri/src/lib.rs` 注册、`tests/domain.mjs` 迁移/新字段断言；SQLite/领域/回归测试与 `cargo check --locked` 通过。
- 前端核心：`710728c`（Antigravity · Gemini Helium）→ main 合并 `caecad9`：新增 `src/data/excelExams.ts`（SheetJS `xlsx@0.18.5`）、`src/components/import/ExamXlsxImportButton.tsx`、`src/pages/ExamsPage.tsx`、`src/components/modals/ExamDetailModal.tsx`、`src/data/calendarLayout.ts`；修改 `App.tsx`、`AppShell.tsx`、`TodayPage.tsx`、`CalendarPage.tsx`、`ExamsSection.tsx`、`ExamModal.tsx`、`TodoDetailModal.tsx`、`exams.ts`、`types.ts`、`base.css`、`package.json`/`package-lock.json`。
- 高级版：`665a2bf`（Antigravity · Gemini Helium，独立本地分支 `rwin11-new-del/r13-advanced`，**未合并 main、未推送任何远端**）：新增 `.env.basic/.advanced/.preview`、`src/data/edition.ts`、`plugins.ts`、`homeLayout.ts`、`customNav.ts`、`components/plugins/PluginBlockCard.tsx`、`PluginPageView.tsx`、`components/modals/CustomizeModal.tsx`、`pages/CustomNavPage.tsx`、`templates/README.md`、`templates/example-study-block.json`；修改 `package.json`（`build`=preview 模式、`build:basic`、`build:advanced`）、`TodayPage.tsx`（模块化 6 内置模块 + 插件块）、`SettingsPage.tsx`（预览版本切换 + 自定义入口）、`AppShell.tsx`（侧栏/移动底栏自定义导航）、`App.tsx`、`types.ts`、`icons.tsx`、`vite-env.d.ts`、`base.css`。
- 高级版完整代码已复制到本地独立文件夹 `E:\project for Orca git\CourseTodo-advanced\`（不含 `.git`、`node_modules` 已在本地安装、preview `dist/`；无远端、不上传）；`README-ADVANCED.md` 记录构建与后续安装包命名。
- 公开模板：`c95d26a` 将 `templates/README.md`、`templates/example-study-block.json` 同步到公开 main（仅公开模板规范/示例 JSON，不含高级版运行时实现）。
- **公开仓库安全核对**：main 中不存在高级版源文件（`plugins.ts`、`homeLayout.ts`、`customNav.ts`、`edition.ts`、`CustomizeModal.tsx`、`CustomNavPage.tsx`、`PluginBlockCard.tsx`、`PluginPageView.tsx`、`.env.*` 均未跟踪）；`fixtures-private/`、`installer/output/`、`installer/redist/` 继续 gitignore；main 当前仅领先 `origin/main` 本地提交，验收前未 push。

### 本轮实现功能

1. **Excel 导入考试**：`excelExams.ts` 按中文表头解析首表（兼容全角括号/多种连接符、座号去 `.0`、空单元格、非法行计入无效不中断）；解析日期/起止时间/截止时间默认=结束时间/座位号/学年/学期/课程代码/课程名称/考试名称/校区/备注/教学班/学院/考试方式/重修标记；考试类型映射（期中→半期考试；集中→集中考试；分散→分散考试；期末→期末考试；其余核心名），新类型自动加入自定义考试类型并持久化；严格按 `学年|学期|课程代码` 去重（跨批+同文件内），模板首次上传 **新增 4 / 跳过 3 / 无效 0**（唯一课程代码 16409003、02401503、02401519、07401079），重复上传 **0 / 7 / 0**；考试栏展示导入完成摘要与计数。`ExamModal` 扩展座位号、截止日期/时间（默认开始+2h 或结束时间，可编辑，自动跟随未手动修改）、校区、备注，并保留导入元数据。
2. **考试栏与主页/日历交互**：新增「考试」导航页（今天/日历/待办/考试/统计/设置）支持导入 Excel、手动添加、查看/编辑/删除（含二次确认）、待考/已结束分区与历史；主页考试信息移除行内编辑/删除，点击只读 `ExamDetailModal`（字段含课程/考试名称/类型/学年学期/课程代码/日期/起止/截止/地点校区/座位号/备注等），仅「前往日历修改」+ 关闭；主页待办只读 `TodoDetailModal`（无编辑/删除），「前往日历修改」跳转日历对应日期并高亮 `.cal-jump-highlight`；日历中待办/考试可编辑（复用 `CreateTodoModal`/冲突弹窗、`ExamModal`）或删除并全端同步持久化；考试按有效截止/结束时间判断结束（无截止则开始+2h），主页已结束变灰置底，全部结束时主页清空已结束展示（保留提示文案），考试栏/日历保留全部历史。
3. **日历时段统一排布**：`calendarLayout.ts` 将 HH:mm 映射到作息节次分数坐标并做重叠连通簇贪心分栏；周视图将课程、定时待办、考试统一排入对应日列时间网格，同簇事件平分宽度保证零重叠（不再是全部待办置顶轨道），顶部仅保留「全天」带展示全天待办；月视图按时间顺序展示考试/待办芯片（最多 4 项 + `+N 项`，点击待办/考试阻止冒泡不误切日视图）；日视图改为统一时间线（全天优先，定时按开始时间升序）并显示 课程/待办/考试 数量；未导入课表时仍可查看/管理待办与考试并支持跳转高亮；保留农历/节假日四色、调休/补课、无固定时段课程与图例。
4. **主页精简**：移除「开启 25 分钟专注」按钮、`RhythmDial`（24h 节次表镜/呼吸）与顶部 focus pill/专注计时状态；默认主页精简布局，无呼吸/专注展示。
5. **高级版自定义功能（本地文件夹，不上传）**：版本构建模式与预览切换（基础版/高级版/预览 toggle，基础版模式严格隐藏全部高级入口、插件块与自定义导航并忽略高级布局数据）；主页模块化（hero/exams/anniversaries/holidays/courses/todos + 插件块），自定义窗口三标签（主页布局：上移/下移/显隐内置模块、添加/移除/调整插件板块、恢复默认；插件模板：上传 JSON 严格校验、同 id 更新、启用/停用/删除、载入示例模板，安全声明式纯 React 文本渲染，禁止 `dangerouslySetInnerHTML`/HTML/脚本，链接仅 http/https；自定义导航：新增/编辑/启停/删除/排序，绑定启用插件页面或自定义内容，可选图标预设）；`AppShell` 侧栏与 390px 移动底栏渲染自定义导航并键盘适配；`CustomNavPage` 渲染插件页/自定义内容/失效提示；全部持久化（`course-todo.edition.v1/home-layout.v1/plugins.v1/custom-nav.v1`）。公开模板在 `templates/`，示例 `example-study-block.json`（学习小贴士，含主页板块与独立页面）。

### 总控验证与证据

- main：`npm run build` 通过；`node tests/domain.mjs` 通过；`node --test tests/phase34.test.mjs tests/calendar.test.mjs tests/pdf.test.mjs` 16/16 通过（含三份真实 PDF 5/5）；`git diff --check` 通过；`git status` 干净、main 无高级版源文件。
- 高级版文件夹 `CourseTodo-advanced`：`npm install`、`npm run build`（preview）、`npm run build:basic`、`npm run build:advanced` 均通过；本地 `dist` 为 preview 构建并由 4310 预览服务提供（`http://127.0.0.1:4310/` HTTP 200）。
- 累计预览 Playwright 实机 66 项检查全过，0 控制台/页面错误：导航 6 项与主页无呼吸/专注；PDF 20 门导入；Excel 模板导入 4/3/0、字段完整、重复 0/7/0、自动考试类型；手动考试截止/座位默认与保存；主页考试只读弹窗、已结束变灰置底、全部已结束主页清空且考试栏保留历史；主页待办只读与跳转高亮；日历周视图课程/定时待办/考试在时间网格分栏零重叠、顶部仅全天待办、考试块位于网格内；日历修改考试/待办持久化、日历删除考试二次确认与持久化；日视图统一时间线排序 待办10:00→课程10:05→考试10:30；月视图考试/待办标签与点击不误切日视图；高级版自定义窗口三标签；非法 JSON 拒绝不写入；上传示例模板成功启用；添加插件板块/上移/隐藏纪念日并持久化；自定义导航绑定插件页与自定义内容、排序、侧栏显示、页面渲染；高级版主页插件块显示与隐藏纪念日；刷新持久化；切基础版隐藏全部自定义项且刷新保持；切回高级版恢复；假期详情、导航折叠保留；深色主题与 390px 移动端自定义底栏无横向溢出。
- 关键截图（16 张，保存于 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`）：`r13-exams-imported-light-1280x800.png`、`r13-exam-detail-readonly-light-1280x800.png`、`r13-todo-detail-readonly-light-1280x800.png`、`r13-calendar-week-light-1280x800.png`、`r13-calendar-day-light-1280x800.png`、`r13-calendar-month-light-1280x800.png`、`r13-advanced-settings-light-1280x800.png`、`r13-advanced-custom-plugins-light-1280x800.png`、`r13-advanced-custom-layout-light-1280x800.png`、`r13-advanced-custom-nav-light-1280x800.png`、`r13-advanced-home-light-1280x800.png`、`r13-advanced-home-dark-1280x800.png`、`r13-advanced-home-mobile-light-390x844.png`、`r13-advanced-plugin-page-light-1280x800.png`、`r13-advanced-content-page-light-1280x800.png`、`r13-basic-mode-home-light-1280x800.png`。
- **待主人验收；当前未最终打包、未 push。** 验收通过后执行：版本号升级 0.2.0 → main 用 `build:basic` 构建基础版 Tauri release + Inno Setup（`CourseTodo-Setup-0.2.0-basic.exe`）并推送公开 GitHub main 与 Release（替换/更新资产）；`CourseTodo-advanced` 用 `build:advanced` 构建高级版 Tauri + Inno（`CourseTodo-Setup-0.2.0-advanced.exe`）；两个安装包均放入 `CourseTodo-advanced`，仅基础版上传 GitHub（确保公开推送不含高级版代码与敏感信息）。
