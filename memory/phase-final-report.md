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
5. **非阻断遗留项**（不影响核心交付）：前端仍主要使用 localStorage 持久化（SQLite 为原生数据入口预留）；mock/未导入状态仍为示例数据；WebView2 Runtime 实际安装耗时与静默重启行为未测；深色模式若干次级文本对比度与非核心页面细节可继续打磨。
6. **模型/工具依据**：本项目按主人指定分工——总控 DeepSeek Flash 只改 memory/ 与合并；前端 Antigravity · Gemini Helium（`phase34-ui`）；后端 Codex · GPT-6.3-Astra（`phase34-data`）；测试/盲审 Copilot 独立会话（禁用 Opus）；最终打包由总控在主仓库执行。
