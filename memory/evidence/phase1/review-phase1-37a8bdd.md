# 37a8bdd 考试信息增量盲审报告

审查工作树：`rwin11new-del/phase1-review`  
候选基线：`71509b7`  
候选增量：`37a8bdd`  
结论：**不通过（考试增量存在数据持久化失败静默、损坏数据重复 ID 和删除后焦点丢失问题）**

## 审查范围与候选合并

只依据匿名差异 `71509b7..37a8bdd` 与需求进行审查。候选增量涉及考试模型/预览、首页考试卡片、考试弹窗、SQLite migration、测试和相关样式；未合并 `main`。按要求先尝试 `git merge --ff-only 37a8bdd`，因本审查分支含有本地报告提交而分叉；确认 `71509b7` 已是祖先后，以非快进方式合并候选提交 `37a8bdd`。

## 构建与数据层测试

- `npm run build`：通过 TypeScript 检查和 Vite production build。
- `node tests/domain.mjs`：通过，包括 `002_exams.sql` 表结构、增删改、重复 ID 拒绝、日期/时间约束和按时间排序断言。
- 新增 SQL migration `src-tauri/migrations/002_exams.sql:1-9`，包含日期/时间 CHECK、主键及 `(date,startTime)` 索引；`src-tauri/src/lib.rs:14-20` 将其注册为 version 2。
- 前端 model `src/data/types.ts` 与后端 `src/domain/types.ts` 均加入考试类型；`src/domain/exams.ts:5-36` 提供验证、排序及 create/update/delete；`src/data/previewAdapter.ts` 加载 mock，`App.tsx` 用 localStorage 支持阶段一本地持久化。SQLite 前端读写未实现符合本轮“持久化入口留阶段二”的需求。

## 浏览器/Playwright 实测

真实 Chromium 本地预览通过的项目：

- 新增考试：通过日期选择器选定日期，填写科目、时间、地点后保存，首页考试数从 4 场增加到 5 场。
- 编辑：修改科目名和地点后卡片更新。
- 删除：确认后考试卡片从列表移除。
- 正常 localStorage 刷新持久化：重载后新增考试仍存在。
- 按考试时间排序：初始最近考试 `exam-math` 为突出卡；新增同日 09:30 考试后，09:00 考试仍为突出卡，其他待考按时间顺序排列，过去项显示“已结束”。
- 倒计时：08:59 时 09:00 考试显示“还剩 1 分钟”；将页面时钟推进 62 秒后，该考试切为 `data-exam-state="past"` 并显示“已结束”。
- 布局：`390×450`、`390×844`、`720×700`、`1280×800` 均无横向溢出；卡片和侧列表不重叠。窄视口内容纵向超出视窗，由主滚动区承载。
- 深浅主题截图已分别保存至会话 artifacts：`files/exam-feature-light.png`、`files/exam-feature-dark.png`。首页考试区域、最近考试主卡、侧列表、操作按钮在两主题下均可见。
- 本轮增量未改樱花拖尾、原位弹窗关闭和其他前端焦点组件；本轮构建与领域测试通过，未发现已确认的旧功能回归。

## 阻断问题

### 1. localStorage 写入失败会伪报成功，刷新丢失考试

证据：

- `src/data/exams.ts:136-141` 的 `saveStoredExams()` 捕获所有写入异常后空处理。
- `src/App.tsx:165-169` 每次考试状态变化时调用该函数，但不检查写入是否成功。
- `src/App.tsx:218-225` 无条件显示“已添加/已更新”成功 toast。

Playwright 实测通过覆盖 `Storage.prototype.setItem` 让 `course-todo.exams.v1` 抛 `QuotaExceededError`：添加时界面显示成功 toast 且考试立即可见；刷新后新增考试消失，控制台无错误。这违反本地持久化预期，且让用户误以为数据已保存，判定为**阻断**。保留内存态可作为降级，但必须明确通知未持久化，或提供可恢复的持久化重试。

### 2. 异常存储数据未校验重复 ID，更新一个会改动多条考试

证据：

- `src/data/exams.ts:107-131` 逐项校验字段后直接 `filter()`，未拒绝或去重重复 ID。
- `src/App.tsx:196-207` 更新按 ID 对所有考试执行 `map`，相同 ID 的记录都会被更新。
- 展示组件使用 `key={exam.id}`，重复 ID 也会造成 React 列表 key 冲突。

Playwright 实测注入两个字段合法但 ID 相同的 localStorage 记录：两条考试均显示；编辑“重复一”后，“重复二”也被同步改成相同科目、日期、地点。候选所加 domain helper 会拒绝 create 的重复 ID，但实际 App handler 和 localStorage loader 没有使用该 helper。用户要求检查异常数据，判定为**阻断数据完整性问题**；应在载入时处理重复 ID并告知修复，或在应用增删改层保证唯一 ID。

另外，`loadStoredExams()` 对畸形 JSON 返回 fallback，而 App mount 后的 save effect 会将 fallback 写回同一 key；对字段异常记录则静默过滤后存回。此恢复会丢弃无法解析的原始内容，至少应告知用户发生了数据修复/丢弃。

### 3. 删除考试后焦点落到 BODY，模态焦点没有合理返回目标

证据：

- `src/components/today/ExamsSection.tsx` 把编辑/删除按钮作为 `sourceEl` 传入删除确认弹窗。
- `src/App.tsx:228-230` 确认删除会移除考试卡片，按钮随之从 DOM 删除。
- `src/components/motion/InPlaceModal.tsx:137-140` 仅在原焦点元素仍在 DOM 中时调用 `.focus()`，没有移除后回退到列表标题、添加考试按钮或相邻考试项。

Playwright 删除考试并等待确认弹窗关闭后，`document.activeElement` 为 `BODY`、无 `aria-label`。键盘用户失去当前上下文；判定为**阻断可访问性问题**。应在删除前保存可用回退目标，并在被删 source 不再存在时把焦点转移到稳定的逻辑位置。

## 对其余需求的检查

- 最近考试卡使用独立较大的标题和倒计时，past 考试使用弱化样式及“已结束”。
- 倒计时组件以 30 秒间隔读取 `Date.now()`（`ExamsSection.tsx:26-32`），覆盖了小时/分钟刷新并在过期后重新分区。跨过同日考试开始时间已实测；真实跨午夜的浏览器场景未单独跑，但排序和 `<= nowMs` 分区逻辑可覆盖。
- 新增、编辑、删除操作按钮均有可访问名称（如 `编辑 ${exam.name}`、`删除 ${exam.name}`）；表单项使用标签，日期选择器有 aria-label，确认删除有文本按钮。
- 深浅主题视觉检查通过截图；最近考试卡、倒计时和按钮沿用语义色与玻璃卡片。
- Tauri `minWidth/minHeight`、CSP 和既有 SQLite 配置不在本增量内；考试 migration 已加入，但原生 Tauri 构建和实际 SQLite migration 仍未在 Windows 原生应用内执行。

## app-craft-pro 本地审计

构建产物：

```sh
npm run build
node "C:/Users/Qwaoyin/.agents/skills/app-craft-pro/scripts/audit.mjs" dist/index.html
```

目标 `dist/index.html`：**29/100，4 FAIL、7 WARN**。

考试界面源码分别审计：

```sh
node "C:/Users/Qwaoyin/.agents/skills/app-craft-pro/scripts/audit.mjs" src/components/today/ExamsSection.tsx
node "C:/Users/Qwaoyin/.agents/skills/app-craft-pro/scripts/audit.mjs" src/components/modals/ExamModal.tsx
```

- `ExamsSection.tsx`：**38/100，4 FAIL、5 WARN**。
- `ExamModal.tsx`：**34/100，4 FAIL、6 WARN**。

这些是把全局样式和独立组件分开审计的结果，不能直接用作产品门禁失败证据：A03、A06、A16 因触控、玻璃和 reduced-motion 样式位于共享 CSS 而误报；A18 因目标组件文件不包含整个应用的物理动画组件而误报。ExamModal 的 A13 “闭源系统字体”在源文件内未发现黑名单字体（文件审计行号提示未能对应到任何字体命中），为脚本解析误报。项目在 `src/styles/base.css`、`src/styles/motion.css`、`src/styles/tokens.css` 中提供相应全局实现。

## 非阻断建议与未测项

非阻断建议：

- 让考试 CRUD 共用 `src/domain/exams.ts` 的唯一性验证，避免 UI 与 domain 规则分叉。
- 倒计时把 `aria-live="polite"` 控制在合适频率，避免辅助技术反复播报所有变更。
- 为 localStorage 载入异常、过滤记录和写入失败增加用户可感知反馈。
- 为删除后焦点回退、重复 ID 修复和存储失败降级增加自动化回归测试。

未测项：

- 真正不可用 storage 的浏览器环境下，应用其他既有 `localStorage`（例如主题偏好）访问也未全面验证；本轮仅对考试存储写入失败做故障注入。
- 真实 80%/125%/150% 浏览器缩放和系统 DPI；本轮用 390/720/1280 CSS viewport 验证溢出与几何重叠。
- 原生 Tauri/Windows 窗口、Rust 编译、migration 在插件启动时实际落库。
- 精确当前时刻边界和跨午夜真实计时；同日跨考试时刻、过去考试及时间排序已测试。
