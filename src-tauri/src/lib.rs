use tauri_plugin_sql::{Migration, MigrationKind};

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
    tauri::Builder::default()
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(DATABASE, vec![initial, exams])
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
