use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_sql::{Migration, MigrationKind};

struct TrayState(AtomicBool);

#[tauri::command]
fn set_autostart(app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
    let manager = app.autolaunch();
    if enabled {
        manager.enable()
    } else {
        manager.disable()
    }
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn set_tray_resident(
    app: tauri::AppHandle,
    state: tauri::State<'_, TrayState>,
    enabled: bool,
) -> Result<(), String> {
    app.tray_by_id("main")
        .ok_or("托盘图标不可用")?
        .set_visible(enabled)
        .map_err(|e| e.to_string())?;
    state.0.store(enabled, Ordering::Relaxed);
    Ok(())
}

#[tauri::command]
fn send_desktop_notification(
    app: tauri::AppHandle,
    title: String,
    body: String,
) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|e| e.to_string())
}

fn show_main(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

// The matching preload entry opens the pool during plugin setup, before the UI.
// SQLx enables foreign keys for every SQLite connection. Keep raw SQL IPC
// unavailable to the webview until a native data access API is needed.
const DATABASE: &str = "sqlite:course-todo.db";

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial = Migration {
        version: 1,
        description: "initial schema",
        sql: include_str!("../migrations/001_initial.sql"),
        kind: MigrationKind::Up,
    };
    let exams = Migration {
        version: 2,
        description: "exams",
        sql: include_str!("../migrations/002_exams.sql"),
        kind: MigrationKind::Up,
    };
    let calendar = Migration {
        version: 3,
        description: "calendar extras",
        sql: include_str!("../migrations/003_calendar_extras.sql"),
        kind: MigrationKind::Up,
    };
    let exam_types = Migration {
        version: 4,
        description: "exam types",
        sql: include_str!("../migrations/004_exam_types.sql"),
        kind: MigrationKind::Up,
    };
    let predictions = Migration {
        version: 5,
        description: "holiday predictions",
        sql: include_str!("../migrations/005_holiday_predictions.sql"),
        kind: MigrationKind::Up,
    };
    let exam_extended_fields = Migration {
        version: 6,
        description: "exam extended fields",
        sql: include_str!("../migrations/006_exam_extended_fields.sql"),
        kind: MigrationKind::Up,
    };
    tauri::Builder::default()
        .manage(TrayState(AtomicBool::new(true)))
        .invoke_handler(tauri::generate_handler![
            set_autostart,
            set_tray_resident,
            send_desktop_notification
        ])
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.state::<TrayState>().0.load(Ordering::Relaxed) {
                    api.prevent_close();
                    if let Err(error) = window.hide() {
                        eprintln!("隐藏主窗口失败: {error}");
                    }
                } else {
                    window.app_handle().exit(0);
                }
            }
        })
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .setup(|app| {
            let show = MenuItem::with_id(app, "show", "显示主窗口", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show, &quit])?;
            TrayIconBuilder::with_id("main")
                .icon(app.default_window_icon().expect("missing app icon").clone())
                .tooltip("课迹")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => show_main(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if matches!(
                        event,
                        TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        }
                    ) {
                        show_main(tray.app_handle());
                    }
                })
                .build(app)?;
            Ok(())
        })
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(
                    DATABASE,
                    vec![
                        initial,
                        exams,
                        calendar,
                        exam_types,
                        predictions,
                        exam_extended_fields,
                    ],
                )
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
