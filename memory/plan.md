# 「课迹」课程待办统计器 · 方案与拆分

> 主人确认于 2026-12-27。真实课表 PDF 在 `C:\Users\Qwaoyin\Desktop\袁启尧(2025-2026-2)课表.pdf`、`袁启尧(2026-2027-1)课表.pdf`、`袁启尧(2026-2027-2)课表.pdf`；含个人信息，只复制到 gitignore 的 `fixtures-private/`，不要提交。

## 一、已定需求

| 方面 | 内容 |
|---|---|
| 平台 | Windows 桌面应用，本地离线，数据存本机 |
| 项目 | `E:/project for Orca git/CourseTodo`（本地 git），合并完成后再问你是否推送 |
| 课表导入 | 只认教务系统 PDF；按单元格坐标识别星期×节次；周次支持 `3-16周`、`第1周`、`1-8周,10-17周`、`(单)/(双)`；底部「实践课程 / 其他课程」单独列为无固定时段课程 |
| 作息 | 12 节按学校作息表（08:00 起，21:45 止），设置里可改；同一门课连续节次合并成一块 |
| 学期 | 每份 PDF 一个学期，各设首周日期，可切换；日历按日期显示对应学期 |
| 修改 | 导入先进预览确认页；可改单门课，可对某一次课调课 / 停课 / 补课 |
| 待办 | 自由命名、可分组；全天或指定时段；与课程或已有事项冲突时弹窗列出冲突项，确认后仍可创建 |
| 统计 | 按周：本周课数、每门课已上 / 剩余次数、学期进度；学分课时：总学分、各课学时、按理论 / 实验 / 实践 / 网课汇总 |
| 提醒 | Windows 系统通知，课前 / 待办前提醒，提前分钟可设可关；托盘常驻、开机自启 |
| 界面 | 左侧导航：今天 / 日历（月·周·日）/ 待办 / 统计 / 设置；默认进「今天」；参考 apple-design + app-craft-pro；动画跟手不生硬；少放小字，简约大气 |
| 考试信息（主人 2026-12-27 追加） | 手动添加考试科目、考试时间（日期+时间）、考试地点；可新增/编辑/删除；首页（今天页）按考试时间顺序排列，离当前时间最近的考试字体与框更大更醒目并显示还剩多少天多少小时；过去考试不突出或标为已结束；倒计时随当前时间更新；入口可放首页考试卡片（或设置/待办旁）；沿用液态玻璃风格、比例自适应与深浅主题对比度 ≥4.5:1 |

## 二、技术方案（我定的，有意见可改）

- **Tauri 2 + React + TypeScript + Vite**：安装包小（约 10 MB）、启动快，原生支持系统通知、托盘、开机自启。
- **PDF 解析**：`pdfjs-dist` 取每个文字的坐标，按表格线和列宽归到「星期 × 节次」格子，再拆字段。用你给的三份 PDF 做测试样例。
- **存储**：本地 SQLite（`tauri-plugin-sql`）。
- **动效**：Framer Motion 弹簧动画（跟手、可打断），按 app-craft-pro 的 0.20s 原位缩放、零重影规则。
- **预览窗口**：每个阶段结束，前端在浏览器里出可交互预览（假数据或真实导入），你直接点着看，有改动当场提。

## 三、分工（5 个部分）

| 部分 | 负责 | 主要 skill |
|---|---|---|
| 项目总控 | 和我对齐、维护 `memory/board.md`、拆任务、合并 | grilling、orchestration |
| 前端工程师（含 UI 美化） | 五个页面、日历视图、弹窗、动效、设计系统、视觉美化 | app-craft-pro、apple-design、frontend-design |
| 后端工程师 | PDF 解析、周次展开、SQLite 数据层、冲突检测、通知 / 托盘 / 自启 | pdf |
| 测试工程师 A / B（双盲） | 两人各自独立进行只读检查、互不看对方结果：三份真实 PDF 解析、冲突检测、周次和统计的单元测试，以及界面走查；总控汇总差异 | webapp-testing |
| 独立代码审查员 | 每阶段合并前盲审代码和界面，跑 app-craft-pro 的 audit 脚本 | apple-design（审查模式） |

> [!NOTE]
> app-craft-pro 按手册要求使用独立模式：跳过 `setup.mjs` 联动步骤，`audit.mjs` 只在本地跑。

## 四、阶段（每阶段结束给你一次预览，内容包含之前所有成果）

```mermaid
flowchart LR
  P1["1 骨架与设计系统<br>五页空壳 + 动效"] --> P2["2 课表导入<br>PDF 解析 + 预览确认 + 日历显示课程"]
  P2 --> P3["3 待办<br>分组 + 时段 + 冲突弹窗"]
  P3 --> P4["4 统计 / 提醒 / 调课"]
  P4 --> P5["5 全量测试 + 审查 + 打包安装包"]
```

项目总控使用 DeepSeek · DeepSeek-V4.1-Flash。测试 A 使用 Claude · Swift-Qwen4 35B A3B 512K，测试 B 使用 Copilot（不使用 Opus）。A、B 在各自工作树独立测试，同一阶段的独立盲审另开 Copilot 会话。

测试 A/B 只能读取文件、执行确认无写盘的检查。使用可用的只读权限，禁止创建、修改或删除任何文件，包括测试脚本、报告、快照、缓存、数据库及看板。需要写盘的项目在各自会话说明未测项和原因。两人独立通过会话报告，总控更新看板，修复交实现者。

每个阶段的流程：前端和后端在各自的工作树里并行开发 → 测试工程师自测 → 审查员盲审 → 合并 → 给你预览 → 你确认后清理工作树。


## 阶段二：课表导入与日历课程（主人 2026-12-27 确认进入）

> 目标：PDF 课件按坐标解析 → 导入预览确认页（可改单门课、设学期与首周日期）→ 确认导入 → 今天/日历/统计按学期与周次显示真实课程；累计包含阶段一与考试信息功能。三份真实 PDF 只复制到各工作树 gitignore 的 `fixtures-private/`，不提交。

### 前后端契约

- 后端模块 `src/domain/pdfParser.ts`（依赖 `pdfjs-dist@4.10.38`）导出：
  - `parseTimetablePdf(data: ArrayBuffer | Uint8Array, options?: { filename?: string; workerSrc?: string }): Promise<ParsedTimetable>`
  - `parseWeeks(text: string): number[]`（支持 `3-16周`、`第1周`、`1-8周,10-17周`、`11-13周,16周`、`2-4周(双),8-16周(双)`、`3-15周(单)`、中文/全角逗号与括号等）
  - `expandSessions(courses, firstWeekMonday, totalWeeks?)`（按周次与星期展开课次日期，供测试/后续 SQLite 落库）
- 类型（`src/domain/types.ts` 与前端 `src/data/types.ts` 对齐）：
  - `ParsedCourse { name; type: 'theory'|'lab'|'computer'|'practice'|'online'|'other'; teacher; location; campus; dayOfWeek (1-7，无固定时段为 0); startPeriod; endPeriod (1-12，无固定时段为 0); weeksText; weeks: number[]; credits; hours; teachingClass?; note?; isUnscheduled }`
  - `ParsedTimetable { semesterName: string; courses: ParsedCourse[]; warnings: string[] }`
- 前端读取文件（`<input type="file" accept="application/pdf">`）→ `file.arrayBuffer()` → 通过 Vite `import.meta.glob('../domain/pdfParser.ts', { eager: true })` 动态接入后端解析器（独立前端工作树缺失时可回退到内置示例解析供 UI 自测），浏览器端传入 pdfjs worker URL。
- 预览确认页：展示解析摘要与课程列表；可改单门课（名称/类型/教师/地点/校区/星期/节次/周次/学分/学时）、可剔除课程；可改学期名、首周周一日期（GlassDatePicker）、总周数；警告统一列出；取消不落库；确认后保存学期与课程并切换为当前学期。
- 存储：浏览器预览用 localStorage（如 `course-todo.timetable.v1`）保存导入的学期与课程、当前学期；无存储时回落默认 mock 数据。SQLite 持久化入口与 capability 留在后续原生联调阶段。
- 显示：
  - 今天页：按当前学期与今天日期的周次/星期/周次范围过滤课程，合并连续节次，显示今日课程块（时间、地点、教师、类型）。
  - 日历页：周/月/日视图按当前学期首周与周次显示课程块；连续节次合并为一块；可切换周/今天；显示周次；无固定时段课程（实践/其他/网课）单独列出。
  - 统计页：基于当前学期课程计算总学分、学时、类型汇总、本周课数与学期进度。
  - 顶部学期切换器包含默认学期与所有导入学期；切换后今天/日历/统计同步更新。
- 后端交付：解析器、周次解析、课次展开、类型、真实 PDF 测试（`fixtures-private/` 三份课表 PDF：按坐标归格、多课同格、跨行课名、类型符号、底部实践/其他课程、周次写法）与领域测试；不提交真实 PDF。
- 前端交付：PDF 导入入口（日历页工具栏与设置页课表导入区）、预览确认页与单课编辑、存储与学期切换、今天/日历/统计接入真实课程、周次过滤、无固定时段课程展示；保留既有考试信息、玻璃风格、比例自适应、深浅对比度、键盘焦点/动效。
- 测试与审查：前端/后端各自自测 → 测试 A（Claude Swift-Qwen4 35B）与测试 B（Copilot，双盲只读）→ Copilot 独立盲审 → 合并 main → 累计预览（含 PDF 导入真实解析交互）→ 汇报等主人确认 → 清理阶段二工作树。

## 五、打包与安装（阶段 6，主人审核通过后执行）

> 主人 2026-12-27 要求：产品经主人审核通过后，使用 Inno Setup（ISCC）打包 Windows 安装包；向导允许自行选择安装路径（默认 Program Files，可更改）；安装包自动检测系统缺失的运行依赖（WebView2 Runtime、VC++ 运行库、.NET/其他所需组件等），缺失时自动下载或随包安装，已存在则跳过；先把依赖清单、离线/在线策略、阶段与验收项写入方案；暂不推送 GitHub。

### 运行依赖清单（课迹 Tauri 2 + React + TS + Vite，Windows x64）

| 依赖 | 是否必需 | 说明 / 检测与安装 |
|---|---|---|
| WebView2 Runtime | 必需 | Win11 预装，Win10 可能缺失。检测注册表 `HKLM/HKCU\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}` 的 `pv` 非空且非 `0.0.0.0`；缺失时静默安装 Evergreen Bootstrapper（在线约 1.8MB）或离线安装包（约 150MB），已存在则跳过并记录日志。 |
| Microsoft Visual C++ 2015–2022 x64 运行库 | 必需（默认 MSVC 动态 CRT） | Rust MSVC 目标默认动态链接 CRT；检测 `HKLM\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64`（及 WOW6432Node 视架构）`Installed=1`；缺失时静默运行 `vc_redist.x64.exe /install /quiet /norestart`，已存在跳过。若要完全免装可评估 `-C target-feature=+crt-static`，但须原生构建验证。 |
| .NET Runtime / Node.js / Java | 不需要 | WebView2 基于 Chromium，不依赖 .NET；Tauri 运行时不依赖 Node.js；前端已本地打包。 |
| 系统通知 / 托盘 / 开机自启 | 应用实现依赖 | 由 WebView2 + Tauri 插件/原生代码提供，不引入额外第三方运行库。 |
| 操作系统 | 要求 | Windows 10 1809+ / Windows 11 x64；安装到 Program Files 需管理员权限。 |

### 离线 / 在线安装策略

- **在线精简版（默认）**：安装包随附 WebView2 Evergreen Bootstrapper 与 `vc_redist.x64.exe`（或运行时下载）；安装时先检测，缺失才静默安装并复核，已存在则跳过；需联网但体积小。
- **离线完整版（可选）**：随包附带 WebView2 离线安装包与 `vc_redist.x64.exe`，无网络可装；体积较大（约 +150MB）。
- **Inno Setup 脚本**：`installer/course-todo.iss`，Inno Setup 6（`ISCC.exe`）；`DisallowChangeDir=no` 允许更改目录，默认 `{autopf}\课迹`；开始菜单/桌面快捷方式可选；`[Code]` 段做依赖检测、安装与日志，失败时给出明确提示与手动安装说明；卸载保留用户数据（SQLite 数据库/设置）。
- **兜底说明**：依赖安装失败或不支持的系统版本时，安装程序明确提示缺失项和官方安装链接，不静默继续导致应用打不开。

### 本机工具状态（2026-12-27 更新）

- 主人已安装 Rust 工具链：`rustc 1.101.0` / `cargo 1.101.0`，`stable-x86_64-pc-windows-msvc`，可执行文件位于 `C:\Users\Qwaoyin\.cargo\bin\`（终端 PATH 未刷新时可用完整路径）。
- 本机已有 MSVC（`E:\VS\Community`）与 WebView2 Runtime 159；Inno Setup 6 路径 `C:\Users\Qwaoyin\AppData\Local\Programs\Inno Setup 6\ISCC.exe`。
- 打包阶段工具已就绪，可执行原生构建与 Inno Setup 打包；当前先进行阶段二开发与验收。

### 阶段 6 验收项

1. Rust 工具链/MSVC/Inno Setup 就绪后，`npm run build`、`cargo check`、`tauri build` 成功产出可执行文件与安装资源。
2. `ISCC installer/course-todo.iss` 产出安装包；向导默认 Program Files 且可自行选择安装路径；安装、覆盖安装与卸载正常。
3. 干净环境验证：缺 WebView2 时自动安装或引导、缺 VC++ 时自动安装、已存在时跳过并记录；安装后应用可启动并加载五页。
4. 在线精简版与离线完整版策略分别验证；安装日志、依赖检测结果、静默参数和失败提示可用；卸载不破坏用户数据。
5. 安装包与构建产物哈希、测试记录写入 board/交付报告；主人确认前不推送 GitHub。

## 附录：课表 PDF 格式（2026-12-27 读三份样例得出）

- 来源：中国民航大学教务系统导出 PDF（文件名 `袁启尧(学年-学期)课表.pdf`），有文字层，非扫描件。
- 网格：列 = 星期一~星期日；行 = 节次 1-12（上午1-4，下午5-8，晚上9-12）。星期只能靠单元格坐标判断，纯文本顺序会乱 → 解析需按坐标（如 pdfplumber 表格/字符位置）。
- 单元格：`课程名★ (起-止节)周次/校区:/场地:/教师:/教学班:/教学班组成:/选课备注:/学分:`，一格可有多门课，课程名可能跨行。
- 周次写法：`3-16周`、`第1周`、`1-8周,10-17周`、`11-13周,16周`、`2-4周(双),8-16周(双)`、`3-15周(单)`。
- 类型符号：★理论 ☆实验 ◆上机 ■实践。
- 底部：`实践课程：名■老师(共N周)/周次`、`其他课程：名老师(共N周)/周次/平台`（无固定时段，网课等）。
- PDF 不含每节课的钟点时间。

## 作息时间（主人 2026-12-27 提供截图）

| 节 | 开始 | 结束 |
|---|---|---|
| 1 | 08:00 | 08:45 |
| 2 | 08:50 | 09:35 |
| 3 | 10:05 | 10:50 |
| 4 | 10:55 | 11:40 |
| 5 | 13:30 | 14:15 |
| 6 | 14:20 | 15:05 |
| 7 | 15:35 | 16:20 |
| 8 | 16:25 | 17:10 |
| 9 | 18:30 | 19:15 |
| 10 | 19:20 | 20:05 |
| 11 | 20:10 | 20:55 |
| 12 | 21:00 | 21:45 |

- 同一门课连续节次在日历上合并成一个时间块（如 1-2 节 = 08:00-09:35）。


