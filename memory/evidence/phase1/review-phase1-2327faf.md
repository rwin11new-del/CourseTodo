# 候选 2327faf 阶段一盲审报告

审查工作树：`rwin11new-del/phase1-review`  
候选版本：`2327faf`（盲审前已执行 `git merge --ff-only 2327faf`）  
结论：**不通过**

## 1. app-craft-pro 审计

审计脚本位于本地独立 skill：
`F:/skills/01-用户自定义与通用Skills/app-craft-pro/scripts/audit.mjs`

构建产物审计：

```sh
npm run build
node "F:/skills/01-用户自定义与通用Skills/app-craft-pro/scripts/audit.mjs" dist/index.html
```

审计对象：`dist/index.html`；实际产物中引入的 CSS/JS 位于 `dist/assets/`，脚本没有给出产物具体资源名。结果：**29/100，4 FAIL，7 WARN**。

4 项 FAIL：

| 项目 | 含义 | 判定 |
|---|---|---|
| A03 | 未在审计入口识别 `-webkit-tap-highlight-color`、`user-select`、`touch-action` | **审计脚本误报**：三项实际存在于 `src/styles/base.css:12`、`:48-51` |
| A06 | 未识别立体液态玻璃 `backdrop-filter: blur()` | **审计脚本误报**：多处实际存在于 `src/styles/base.css:161-162, 222-223, 321-322, 375-376, 701-702, 1068-1069, 1158-1159, 1215-1216` |
| A16 | 未识别减少动态效果媒体查询 | **审计脚本误报**：实际存在于 `src/styles/motion.css:281-296`；`PrismSplash.tsx` 和 `SakuraTrail.tsx` 也分别监听减少动态效果 |
| A18 | 未识别水滴物理手效或人味组件 | **审计脚本误报**：候选包含 `SakuraTrail.tsx`、`MeniscusCup.tsx`、`PrismSplash.tsx`、`SegmentedDroplet.tsx`、`DropletFlight.tsx` 等实现；脚本对构建产物入口或外链资源的静态识别能力不足 |

源码审计复核：

```sh
node "F:/skills/01-用户自定义与通用Skills/app-craft-pro/scripts/audit.mjs" src/App.tsx
```

审计对象：`src/App.tsx`。结果：**46/100，3 FAIL，6 WARN**。其中 A03、A06、A16 同属脚本的静态入口识别误报；A18 在源码入口审计中为 PASS，说明构建产物分数中的 A18 是误报。其余 WARN（如 safe-area、overscroll、数字字号、暗色模式）须结合源码复核：

- `index.html:3-6` 已有 `viewport-fit=cover`。
- `src/styles/tokens.css:13-14` 已有 safe-area 变量。
- `src/styles/base.css:32, 136` 已有 overscroll。
- `src/styles/base.css:30, 130` 和 `src/styles/motion.css:165` 已有 tabular-nums。
- `src/styles/tokens.css` 已提供 `[data-theme="dark"]` 双主题。
- `src/styles/base.css:125-131` 和 `:543, 579, 611, 630, 1034` 等存在按压反馈。

结论：候选存在 app-craft-pro 要求的主要实现，但本地审计脚本对外链构建产物和源码的静态识别不完整，不能直接用 `29/100` 作为完整否决证据。审计脚本的低分是人工复核与候选实现的一部分证据，不代表这 4 项 FAIL 均是真实产品缺陷。

## 2. Tauri SQLite 接线

候选后端骨架证据：

- `src-tauri/Cargo.toml:19` 已声明 `tauri-plugin-sql`（SQLite feature）。
- `src-tauri/tauri.conf.json:12-14` 声明 SQL plugin，并 preload `sqlite:course-todo.db`。
- `src-tauri/src/lib.rs:1-22` 注册迁移和 SQL plugin；`001_initial.sql` 通过 `include_str!` 接入。
- `src-tauri/migrations/001_initial.sql:1-119` 已定义作息、学期、课程、组件、课程安排、调整、待办、提醒及有效课程视图等表结构。
- `src-tauri/capabilities/default.json:6-8` 仅有 `"core:default"`，没有 SQL plugin 权限。
- `src-tauri/tauri.conf.json:28-29` 已配置生产和开发 CSP；生产 CSP 限制脚本、样式、图片、字体和 IPC 连接。

前端证据：

- `package.json` 没有 `@tauri-apps/plugin-sql` 或其他 Tauri SQL 依赖。
- 前端没有查询 `@tauri-apps/plugin-sql`、`Database.load`、数据库 `load`、`execute` 或 `select` 的调用。
- `src/App.tsx:31-34` 当前只加载 `DEFAULT_*` mock 数据和 `loadPreviewCourses()`。
- `src/domain/mock.ts` 和 `src/data/previewAdapter.ts` 提供预览数据适配，不是持久化数据接线。
- 待办、主题、课程调整和作息等状态主要保存在 React state；只有主题偏好写入 `localStorage`，页面刷新不会持久化业务数据。

阶段一合并阻断理由：

这不是“完全没有 SQLite 接线”，候选已经具备插件、迁移和 preload骨架，也通过了内存数据库约束测试。但它没有形成可工作的前端持久化闭环：没有前端 SQL 包、没有数据库读取/写入调用，也没有 SQL capability。当前预览即使迁移成功执行，用户的待办或课程调整仍不会落库。按照阶段一“数据模型与 SQLite 表结构、Tauri SQLite 接线”的验收要求，这是合并阻断项。

原生验证限制：本机没有 Rust/Tauri 原生构建环境，因此无法验证插件实际启动、落库、Windows 原生打包及 SQLite pool 行为。该项为未测，不是可以据此改判为通过的证据。

## 3. 浏览器矩阵与交互实测

已通过的构建、测试和浏览器项：

- `npm ci --no-audit --no-fund`：通过。
- `npm run build`：通过，包含 `tsc --noEmit` 和 Vite build。
- `node tests/domain.mjs`：通过。
- Playwright Chromium：本地开发服务器响应 `200`，用 9 种视口走查五页导航。
- 视口包括 `1920×1080`、`1600×1000`（16:10）、`2560×1080`（21:9）、`1024×768`（4:3）、`390×844`（窄窗）、`720×450`、以及 `1600×900`、`1024×576`、`853×480` 的缩放等价窗口。
- 每组窗口逐页切换“今天/日历/待办/统计/设置”，五页标题均可见。
- 对每组窗口检查 `documentElement.scrollWidth <= innerWidth` 和 `body.scrollWidth <= innerWidth`，未发现横向溢出。
- 新建待办弹窗可打开、含 `aria-modal="true"`、可在前后 Tab 后保持焦点于弹窗内，并可按 Escape 关闭且无残留 dialog。
- 浏览器走查未发现页面级控制台错误或 `pageerror`。
- 首屏截图可正常显示课迹开屏；开屏后进入主界面。

矩阵说明：

- 这些是通过缩小物理视口、等价窗口尺寸模拟浏览器缩放后的实测，不是 Chrome DevTools 中直接设置 80%/125%/150% 缩放的全分辨率实测。
- 未实际连接 Tauri/Windows 原生窗口，因此没有验证系统 DPI 缩放、原生窗口最小尺寸约束和 Tauri WebView 具体渲染差异。
- 临时 Playwright 测试文件已删除，候选产品源码未修改。

发现的交互/布局问题：

- 未发现本轮已测矩阵中的横向溢出、页面重叠或主导航错位。
- 未发现已测弹窗的焦点逃逸。
- 未发现已测页面或弹窗的控制台错误。
- 不能据此宣称在真实 80%/125%/150% 缩放、全部 DPI 或真实 Tauri 窗口下已完成验证。

## 4. 其他非阻断问题、建议与未测项

非阻断建议：

- 将审计脚本的构建产物目标改为同时检查 CSS/JS 文件或补充源码解析，避免把已实现的玻璃、减少动效、触控和物理组件误判为 FAIL。
- 前端增加 `@tauri-apps/plugin-sql` 依赖和受控数据库服务层，完成前端 select/execute 接线后再打开业务持久化。
- 为 SQL plugin 增加精确 capability/permission，而不是只保留 `core:default`。
- 补充原生 Tauri 启动和落库测试，以及真实 DPI、窗口缩放和浏览器缩放截图。
- 进一步实测弹窗内 GlassSelect/GlassDatePicker 的双向 Tab、方向键、Escape 和焦点返回，特别是不同窄宽度和深浅主题。

未测项：

- 原生 Tauri 构建、启动和 SQLite 写入落库。
- Rust/Tauri 侧通知、托盘和开机自启。
- Windows 系统通知与实际托盘常驻。
- 真实 PDF 导入解析（阶段一候选未见 PDF 原型执行链）。
- 浏览器缩放 80%/125%/150% 的真实缩放模式与系统 DPI。
- 真实桌面窗口的 16:9、16:10、21:9、4:3 和窄窗尺寸矩阵。
- 屏幕阅读器/高对比度/强制颜色模式。
- 长时间樱花拖尾动画和内存清理的自动化采样。
