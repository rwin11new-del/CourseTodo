# 阶段三+四交付与预览报告（待主人验收）

- 日期：2026-12-27
- 本地 main：`ad68a9a`（含阶段一至四全部成果；领先 origin 15 个提交，按主人要求验收通过前不推送 GitHub、不最终打包）
- 累计可交互预览：`http://127.0.0.1:4310/`（Vite preview，来自本地 main 构建，阶段一至四全部成果均可交互）
- 关键截图：`C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\`（9 张：today 深浅、todos、冲突弹窗、课程详情调课、日历调整、设置提醒等）；阶段二预览截图在 `C:\Users\Qwaoyin\Desktop\课迹阶段二预览\`

## 本阶段完成内容

- 待办：分组新建/重命名/删除（删组保留待办归未分组）、全天或指定时段、新增/编辑/删除/完成、与当天课程及已有事项冲突弹窗（含全天/定时重叠、编辑排除自身、确认仍保存/取消返回保留草稿）、localStorage 持久化与默认回落；今天页/待办页共用数据联动。
- 调课/停课/补课：课程详情弹窗按单次课调整（改日期/节次/地点/备注、停课隐藏、补课新增），可一键清除恢复；应用到日历周/月/日与今天页，localStorage 持久化。
- 提醒与托盘/自启：设置持久化；每 30 秒检查今日课程与定时/全天（本地 09:00）待办，进入提前分钟窗口触发应用内玻璃 toast，并优先走 Tauri 原生通知（浏览器回落 Notification），同项同日去重；前端 `src/data/native.ts` 调用 Rust 命令 `set_autostart`/`set_tray_resident`/`send_desktop_notification`；Rust 注册通知/自启插件与托盘图标菜单，窗口关闭按托盘常驻设置隐藏或退出。
- 打包准备：`installer/course-todo.iss`、`installer/build.ps1`（应用名课迹、`DefaultDirName={autopf}\课迹` 且 `DisableDirPage=no` 自选路径、WebView2/VC++ x64 注册表检测与随包/官方下载静默安装、失败中止、快捷方式/卸载/x64、中文向导提示与 ISCC 编译命令说明）；已用 ISCC 验证语法/编译通过，未发布。

## 自测与验收

- `npm run build` 通过；`node tests/domain.mjs`、`node tests/phase34.test.mjs`（4/4）、`node tests/pdf.test.mjs`（三份真实 PDF 5/5）通过；`cargo check` 通过。
- 前端 Playwright 自测 28/28（待办分组/冲突/持久化、调课停课补课、提醒设置与持久化、统计无崩溃）通过，0 控制台/页面错误。
- 按简化流程：1 次 Copilot 快速只读冒烟发现“全天待办未触发提醒”已修复（按本地 09:00 + todoLeadMinutes），1 次 Copilot 轻量盲审指出的阻断“原生托盘/自启/通知未接通”已修复（前后端命令桥接 + 窗口关闭行为）并重新自测通过。
- 未测/说明：Windows 桌面端原生通知弹出、托盘图标交互、开机自启实际注册、Inno 安装包在干净机的依赖补装与卸载需在验收后最终构建/打包阶段验证；真实浏览器 Notification 授权弹出依赖用户授权。

## 待主人确认

- 请打开 `http://127.0.0.1:4310/` 并查看 `C:\Users\Qwaoyin\Desktop\课迹阶段三四预览\` 截图验收阶段一至四累计成果。
- 验收通过后立即执行：`installer/build.ps1`（重建最新 release + ISCC 打包，含依赖检测/自选路径）、推送本地 main 与交付安装包到 GitHub，并汇报交付路径/哈希/链接；如需修改请指出，修复一次后重新交付预览。
