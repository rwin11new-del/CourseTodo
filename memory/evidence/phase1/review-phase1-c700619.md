# c700619 考试信息修复增量盲审报告

审查工作树：`rwin11new-del/phase1-review`  
候选基线：`37a8bdd`  
候选增量：`c700619`  
结论：**通过；37a8bdd 的三个阻断均已修复。另有一个极低概率 ID 碰撞边界建议，未作为阻断。**

## 范围、构建和测试

仅依据本轮需求、匿名增量 `37a8bdd..c700619` 和本工作树的实际测试进行判断。`git merge --no-ff c700619` 成功；未修改产品源码、未合并 `main`、未推送。

- `npm run build`：通过，TypeScript 检查及 Vite production build 均成功。
- `node tests/domain.mjs`：通过。
- Playwright 故障注入、常规考试流程及响应式检查均在本地 `vite preview` 的 Chromium 中执行。

## 原三个阻断复核

### 1. localStorage 写入失败：提示并支持重试，已修复

`src/data/exams.ts:200` 起，`saveStoredExams()` 返回成功/失败结果，不再吞掉错误；`src/App.tsx:179-203` 在保存失败时保留会话内数据、展示未持久化提示和“重试保存”操作。通过覆盖 `Storage.prototype.setItem` 令考试 key 抛出 `QuotaExceededError` 复测：提交后显示“未能保存到本地”提示；恢复存储并点击重试后，考试写入 localStorage，提示消失。通过。

### 2. 异常存储记录与日期验证：已修复

`src/data/exams.ts:19-26` 校验日期的年月日与构造日期相符，`2026-02-30` 被拒绝；`132-184` 校验记录并按 ID 去重，保留首条有效记录，加载过程不写回原 key。对两个相同 ID 的合法记录、一条溢出日期记录进行故障注入：页面只显示首条有效记录，重复项与非法日期被忽略，并显示修复提示；初次挂载后 localStorage 原始 JSON 完全未变。另以畸形 JSON `{not-json` 复测：显示提示且原始内容不被挂载流程覆盖。通过。

新增 ID 使用 `crypto.randomUUID()`，无该 API 时使用时间戳加单调序号（`src/data/exams.ts:10-16`），避免正常运行中的同毫秒新增互撞；关于严格碰撞检查见“非阻断建议”。

### 3. 删除考试后的焦点返回：已修复

`src/components/modals/InPlaceModal.tsx:142-143` 在原触发元素已卸载时将焦点交给 `fallbackFocusRef`；删除考试弹窗把首页“添加考试”按钮作为回退焦点目标（`src/App.tsx:496`）。Playwright 删除最近一场后实测 `document.activeElement` 正是“添加考试”按钮，而非 `BODY`。通过。

## 其余指定项及回归

- 深色主题焦点颜色改用 `--focus-ring: #8eaeff`（`src/styles/tokens.css:216`），所有按钮、输入框、日期控件的 focus-visible 样式引用该 token。按 CSS 实际色值计算，`#8eaeff` 对代表性暗色面板 `#1e2430` 为 **7.15:1**，对窗口底色 `#181d25` 为 **7.77:1**，高于 3:1 要求。
- 错误横幅加入深色专用前景/背景：`#fecdd3` 与红色半透明层合成在 `#1e2430` 面板上的代表性对比度约 **9.78:1**；浅色 `#a61d2f` 在白色面板上合成浅红背景后的对比度约 **6.31:1**。均超过 4.5:1。
- 最近考试倒计时使用 `aria-live="polite"`（`src/components/today/ExamsSection.tsx:158`），仅最近考试主卡播报；组件每 30 秒检查时间，文本通常至多每分钟变化一次。属性设置已核实，未使用屏幕阅读器验证实际播报行为。
- 常规流程回归：最近考试按时间排序正确；新增、编辑、删除及正常持久化均通过。
- 视口回归：`390×450`、`390×844`、`720×450`、`1280×800` 下，浏览器文档及考试面板均无横向溢出；主卡与列表无新增重叠。

## app-craft-pro 审计

脚本：`C:\Users\Qwaoyin\.agents\skills\app-craft-pro\scripts\audit.mjs`。目标分别为 production HTML 入口和应用/考试相关源码：

```sh
node "C:\Users\Qwaoyin\.agents\skills\app-craft-pro\scripts\audit.mjs" dist/index.html
node "C:\Users\Qwaoyin\.agents\skills\app-craft-pro\scripts\audit.mjs" src/App.tsx
node "C:\Users\Qwaoyin\.agents\skills\app-craft-pro\scripts\audit.mjs" src/components/today/ExamsSection.tsx
node "C:\Users\Qwaoyin\.agents\skills\app-craft-pro\scripts\audit.mjs" src/data/exams.ts
```

| 审计目标 | 分数 | FAIL | WARN |
|---|---:|---:|---:|
| `dist/index.html` | 29/100 | 4 | 7 |
| `src/App.tsx` | 46/100 | 3 | 6 |
| `src/components/today/ExamsSection.tsx` | 38/100 | 4 | 5 |
| `src/data/exams.ts` | 34/100 | 4 | 6 |

这是逐个文件审计，不能作为多文件应用整体未达标的证据：HTML 入口不内嵌独立 CSS/React 组件；A02/A03/A06/A16 等检查会因 safe-area、触控、玻璃和 reduced-motion 实现在 `tokens.css`、`base.css`、`motion.css` 而误报；A18 也会因物理交互组件位于其他文件而漏检。`App.tsx` 能命中三个组件关键字而报告 A18 PASS，但考试组件单文件报告 A18 FAIL，正体现脚本的单文件解析限制。审计结果留档作局部静态扫描参考，不以其分数替代全应用源码与浏览器检查。

## 非阻断建议与未测项

- **低概率 ID 碰撞建议**：为验证唯一性，Playwright 将 `crypto.randomUUID()` 固定返回同一值并连续新增两场考试，结果两条记录可拥有相同 ID。真实 UUID v4 碰撞概率极低，正常生成 ID 可满足通常的碰撞抗性；但当前实现未把生成值与 `examsRef.current` 中已有 ID 比较，因此并非逻辑上的绝对唯一保证。可在新增时检查现有 ID 并重试生成，以覆盖受限/模拟 RNG 或已有记录恰好撞值的情形。基于只在强制固定 UUID 时复现，列为非阻断硬化项。
- 畸形或重复记录的提示在本次读取时说明“已修复/已忽略”，但为了遵守“不在挂载读取时覆盖原 key”，底层 key 会保留原始数据，直到用户下一次显式保存；可以将提示文字说得更精确，避免用户误以为原始存储已被自动清理。
- 未运行 Tauri 原生应用、Rust 编译或真实 SQLite 集成；本轮未以屏幕阅读器验证 `aria-live` 播报，也未做实际操作系统 DPI/浏览器缩放矩阵。`node tests/domain.mjs` 覆盖领域及 migration 断言，不能替代原生运行测试。
