# 阶段一前端集成说明（课迹）

## 1. 本地预览与构建

```bash
npm install
npm run dev       # 默认 http://127.0.0.1:1420
npm run typecheck # tsc --noEmit
npm run build     # 生成 dist/
```

> 注：本分支未提交 `src/domain/` 下任何文件；Tauri 骨架已就绪（`src-tauri/`），待本机安装 Rust 工具链后可执行 `tauri dev` / `tauri build`。

## 2. 后端 `src/domain/mock.ts` 接入约定

`src/data/previewAdapter.ts` 通过 Vite 原生 `import.meta.glob('../domain/mock.ts', { eager: true })` 读取后端约定的命名导出 `mockCourses`：

- 当仓库中存在 `src/domain/mock.ts` 并导出 `export const mockCourses = [{ name: '...' }, ...]` 时，前端自动启用该数据，并在「今天」顶部徽章与「设置」数据源栏显示已接入状态。
- 当 `src/domain/mock.ts` 尚未合并时，分支仍可独立通过 `tsc --noEmit` 与 `vite build`，自动使用 `src/data/fallbackPreview.ts` 作为本地预览数据。

### 可选字段映射（`previewAdapter.ts`）

`name: string` 为唯一必填字段；以下字段若存在会自动映射，缺失时使用合理默认值：

- `id`、`teacher`、`location` / `room`、`campus`、`semesterId`、`teachingClass`、`note`
- `type` / `courseType` / `kind` / `category`（识别 `theory/lab/computer/practice/online` 或 `理论/实验/上机/实践/网课` 及符号 `★☆◆■`）
- `dayOfWeek` / `weekday` / `day`（1-7）、`startPeriod` / `periodStart`、`endPeriod` / `periodEnd`（1-12）
- `weeks`（`number[]`）、`weeksText` / `weekLabel`、`credits` / `credit`、`hours`、`isUnscheduled` / `unscheduled`

## 3. 阶段二正式联调步骤

1. 合并后端 `phase1-data` 分支（引入 `src/domain/mock.ts` 及 SQLite 类型定义）。
2. 运行 `npm run build` 验证 `previewAdapter.ts` 自动命中 `mockCourses` 并正常渲染五页。
3. 阶段二将 `previewAdapter.ts` 替换为 `src/domain/` 的正式 Tauri SQLite 查询与 PDF 导入服务；`src/data/types.ts` 可直接对齐后端实体类型。
4. 安装 Rust / WebView2 环境后验证 `cargo check` 与 `tauri dev`。
