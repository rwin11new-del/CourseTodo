# 93a61c2 增量盲审报告

审查工作树：`rwin11new-del/phase1-review`  
审查基线：`2327faf`  
候选增量：`93a61c2`  
结论：**增量通过；继承阶段一的 Tauri SQLite 接线问题仍阻断整体阶段一合并**

## 1. 增量范围与合并方式

本轮只依据匿名增量 `git diff 2327faf..93a61c2 -- . ':(exclude)memory'` 审查。增量只包含：

- `src/components/motion/SakuraTrail.tsx`
- `src/components/motion/InPlaceModal.tsx`
- `src/styles/base.css`
- `src/styles/motion.css`

审查分支因本地盲审报告提交而无法对候选执行直接 `git merge --ff-only 93a61c2`，已先确认候选基线已包含，随后以合并提交方式纳入 `93a61c2`，未合并 `main`。

## 2. 樱花鼠标拖尾

修复主线为 `src/components/motion/SakuraTrail.tsx`：

- 增量把原来的输入驱动一次性绘制改为持续 tick：`scheduleDraw()` 在 `:97-101` 预约下一帧，`tick()` 在 `:104-139` 更新花瓣并在数组仍非空时继续预约帧。
- 停止鼠标移动后，花瓣不再走原来的单帧停帧逻辑；它们继续由 `vx/vy/vRot/sway*` 更新并按 `life/maxLife` 降低透明度，直到 `progress >= 1` 或越过画布底部后从数组移除。
- 数组清空后，tick 在 `:140-144` 清空画布并不再预约帧，修复了停手立即停帧的问题。
- 鼠标再次移动时，`spawnAt()` 在 `:146-174` 再生成花瓣并调用 `scheduleDraw()`；每帧最多生成一次，保留最多 80 个花瓣的上限。
- 页面隐藏时取消 raf；恢复可见且仍有花瓣时在 `:184-190` 重置时间并继续；减少动态效果在 `:193-202` 清空花瓣并取消 raf；卸载在 `:228-238` 清理监听和待决 raf。

结论：主需求实现正确，没有发现花瓣停在原地或停手立即停帧的回归。浏览器实测记录：

- 初始：`count=0, pending=false, draws=0`
- 移动后：`count=11, pending=true, draws=18`
- 停止约 300ms：画布仍有花瓣，`count=12, pending=true, draws=40`
- 停止约 2.6s：花瓣清空，`count=0, pending=false, draws=122`
- 再次移动恢复生成并继续刷新。

浏览器数值来源于真实 Playwright Chromium；canvas 数据集使用组件已有的 `dataset.pending/count/draws/reduced`。

## 3. 弹窗关闭零重影与焦点

增量为 `src/components/motion/InPlaceModal.tsx` 和 `src/styles/motion.css`：

- 新增 `hiddenSourceElRef` 在 `:31-40` 跟踪隐藏中的源元素，关闭计时器在 `:132-139` 统一清除。
- 打开时只隐藏当前源元素，在切换到其他源时先恢复旧元素；卸载时在 `:209-214` 再恢复，避免留下残留的 `source-row-ghost-out` 类。
- 关闭时不再依赖保存的 `sourceEl` 变量直接清除，而由当前跟踪引用清除，修复来源切换或关闭逻辑复用时可能漏恢复的问题。
- 壳层在 `:238-240` 只在 `open && isOpenVisual` 时保留 `.is-open`；关闭文本由 `src/styles/motion.css:16-26` 改为立即 0ms 启动、60ms 透明、90ms 位移退出。
- 打开文本仍在 `:24-26` 延迟 95ms 显现，壳体动画仍为 200ms，符合关闭和打开均为短程原位缩放。
- 减少动态效果仍由壳体逻辑和全局媒体查询处理；关闭计时器 reduced 分支仍为 100ms。
- Tab 陷阱、Escape、初始焦点和焦点返回逻辑保留在 `InPlaceModal.tsx:48-82, 89-139, 147-157, 219-236`，未发现增量回归。

浏览器实测：打开新建待办后 Escape，等待 250ms，dialog 数量为 0；未发现关闭残留。

结论：增量修复了关闭时源元素与弹窗内容的状态隔离，关闭和打开的零重影文本时序满足静态审查。未发现已测界面中的焦点逃逸或关闭残留。

## 4. 比例自适应与导航可访问性

增量导航对比度：

- `src/styles/base.css:278-294` 将侧栏选中态文字改为 `var(--accent-ink)`，选中胶囊改为 `var(--accent-soft)`；深色主题在 `:294-297` 使用明亮边框与独立阴影。
- 浅色 `--accent-ink: #2448C4`；深色 `--accent-ink: #8EAEFF`，符合文本在其对应主题的语义阅读需求。
- 选中胶囊使用透明钴蓝强调，不再使用浅色中性 thumb；主人指定的 `#3765F6` 仍为浅色和深色中的核心 accent。
- `src/styles/motion.css:145-148` 同类分段控件使用相同 `accent-ink` 语义。

浏览器通过项：

- 窗口 `1920×1080`、`1600×1000`、`2560×1080`、`1024×768`、`390×844`、`720×450`、`853×480` 均无横向溢出。
- 每组的 `root.scrollWidth <= innerWidth` 与 `body.scrollWidth <= innerWidth` 均通过。
- 深浅主题切换可通过；实测浅色/深色主题切换后导航选中态文字保持可读语义色。
- 未发现已测页面或弹窗控制台错误。

未发现增量引入的布局错位、横向溢出或选中导航丢失钴蓝强调。

## 5. 构建与测试

通过：

- `npm run build`：通过 `tsc --noEmit` 和 Vite build。
- `node tests/domain.mjs`：通过。
- Playwright Chromium：樱花生命周期、弹窗关闭、深浅主题切换、7 组比例矩阵通过。

## 6. app-craft-pro 审计

构建产物审计命令：

```sh
npm run build
node "F:/skills/01-用户自定义与通用Skills/app-craft-pro/scripts/audit.mjs" dist/index.html
```

审计对象：`dist/index.html`。结果：**29/100，4 FAIL，7 WARN**。

与上一轮相同，A03/A06/A16/A18 在构建产物入口上出现静态解析误报：

- A03：`-webkit-tap-highlight-color`、`user-select`、`touch-action` 实际在 `src/styles/base.css:12,48-51`。
- A06：`backdrop-filter` 实际在多个玻璃组件 CSS 中。
- A16：减少动态效果实际在 `src/styles/motion.css:281-296`，组件中也监听相应媒体查询。
- A18：Sakura、MeniscusCup、PrismSplash、InPlaceModal、DropletFlight 等实现存在，但脚本只识别外链构建产物入口时无法找到。

分别审计增量源码：

- `node "F:/skills/01-用户自定义与通用Skills/app-craft-pro/scripts/audit.mjs" src/components/motion/SakuraTrail.tsx`：**48/100，2 FAIL，7 WARN**；A16 已 PASS，A18 仅命中 1 项而不是反映完整应用。
- `node "F:/skills/01-用户自定义与通用Skills/app-craft-pro/scripts/audit.mjs" src/components/motion/InPlaceModal.tsx`：**48/100，2 FAIL，7 WARN**；A10/A16 已 PASS，A18 命中原位缩放实现。

结论：分数偏低主要是单文件脚本对多文件应用、外链 CSS/JS 的静态解析限制，不应据此判定增量产品缺陷；人工复核确认新增樱花和弹窗逻辑存在，并且减少动效、原位缩放和回收逻辑可见。

## 7. 阻断问题与建议

本增量阻断问题：**无新增阻断问题**。

继承阶段一的既有阻断问题：

- 前端仍未接入 `@tauri-apps/plugin-sql` 或数据库 select/execute 调用。
- `src-tauri/capabilities/default.json:6-8` 仅有 `core:default`，没有 SQL capability。
- 当前业务数据仍主要是 React state/mock；主题之外的待办、课程调整和作息没有持久化落库闭环。

该问题不由本增量修改；它仍属于阶段一整体合并阻断项。

非阻断建议：

- 为樱花 tick 增加自动化可见性断言，直接检查停止后 `draws` 增加、清空后 `pending=false`、移动后再次生成。
- 为弹窗关闭增加可视帧或截图断言，验证源文字和弹窗文字没有同帧重叠。
- 在深浅主题下补实际计算的文本/胶囊对比度数值，尤其是侧栏 选中态和弹窗焦点环。
- app-craft-pro 审计脚本应支持合并构建产物的 CSS/JS 资源或源码目录，以减少静态误报。

未测项：

- 真实 Tauri/Windows 窗口和系统 DPI 缩放。
- 真实浏览器缩放 80%/125%/150% 的 DevTools 缩放模式。
- 原生 SQLite 启动和落库。
- 长时间樱花内存采样和高 DPI 设备缩放。
- 屏幕阅读器、高对比度和强制颜色模式。
