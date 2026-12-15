#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::{fs, io::Write, path::PathBuf, sync::{Mutex, atomic::{AtomicBool, Ordering}}};
use tauri::{Emitter, Manager};

#[derive(Default)]
struct DocumentPath(Mutex<Option<PathBuf>>);

#[derive(Default)]
struct QuitPermission(AtomicBool);

#[derive(Serialize)]
struct OpenedFile { name: String, text: String, path: String }

fn file_info(path: &PathBuf, text: String) -> OpenedFile {
    OpenedFile {
        name: path.file_name().unwrap_or_default().to_string_lossy().into_owned(),
        path: path.to_string_lossy().into_owned(), text,
    }
}

fn write_document(path: &std::path::Path, text: &str) -> Result<(), String> {
    // Atomic replacement keeps the original intact if writing the temporary file fails.
    let parent = path.parent().ok_or("Missing parent directory")?;
    let mut temporary = tempfile::NamedTempFile::new_in(parent).map_err(|e| e.to_string())?;
    if let Ok(metadata) = fs::metadata(path) {
        temporary.as_file().set_permissions(metadata.permissions()).map_err(|e| e.to_string())?;
    }
    temporary.write_all(text.as_bytes()).map_err(|e| e.to_string())?;
    temporary.as_file().sync_all().map_err(|e| e.to_string())?;
    temporary.persist(path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn open_document(app: tauri::AppHandle) -> Result<Option<OpenedFile>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = rfd::FileDialog::new().add_filter("Markdown", &["md", "markdown"]).pick_file() else { return Ok(None) };
        let text = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        *app.state::<DocumentPath>().0.lock().map_err(|e| e.to_string())? = Some(path.clone());
        Ok(Some(file_info(&path, text)))
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn open_recent_document(app: tauri::AppHandle, path: String) -> Result<Option<OpenedFile>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let path = PathBuf::from(path);
        let extension = path.extension().and_then(|s| s.to_str()).unwrap_or("").to_ascii_lowercase();
        if !path.is_absolute() || !["md", "markdown"].contains(&extension.as_str()) { return Err("Invalid Markdown file path".into()); }
        let text = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        *app.state::<DocumentPath>().0.lock().map_err(|e| e.to_string())? = Some(path.clone());
        Ok(Some(file_info(&path, text)))
    }).await.map_err(|e| e.to_string())?
}

// Structure-file dialogs deliberately do not touch DocumentPath.
#[tauri::command]
async fn open_structure() -> Result<Option<OpenedFile>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let Some(path) = rfd::FileDialog::new().add_filter("Markdown", &["md", "markdown"]).pick_file() else { return Ok(None) };
        let text = fs::read_to_string(&path).map_err(|e| e.to_string())?;
        Ok(Some(file_info(&path, text)))
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn export_structure(app: tauri::AppHandle, text: String, suggested_name: String) -> Result<Option<OpenedFile>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut dialog = rfd::FileDialog::new().add_filter("Markdown", &["md"]).set_file_name(&suggested_name);
        if let Ok(directory) = app.path().document_dir() { dialog = dialog.set_directory(directory); }
        let Some(path) = dialog.save_file() else { return Ok(None) };
        write_document(&path, &text)?;
        Ok(Some(file_info(&path, text)))
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
async fn save_document(app: tauri::AppHandle, text: String, suggested_name: String, save_as: bool) -> Result<Option<OpenedFile>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let current = app.state::<DocumentPath>().0.lock().map_err(|e| e.to_string())?.clone();
        let path = if !save_as && current.is_some() { current } else {
            let mut dialog = rfd::FileDialog::new().add_filter("Markdown", &["md"]).set_file_name(&suggested_name);
            if let Some(parent) = current.as_ref().and_then(|p| p.parent()) { dialog = dialog.set_directory(parent); }
            else if let Ok(directory) = app.path().document_dir() { dialog = dialog.set_directory(directory); }
            dialog.save_file()
        };
        let Some(path) = path else { return Ok(None) };
        write_document(&path, &text)?;
        *app.state::<DocumentPath>().0.lock().map_err(|e| e.to_string())? = Some(path.clone());
        Ok(Some(file_info(&path, text)))
    }).await.map_err(|e| e.to_string())?
}

#[tauri::command]
fn reset_document(state: tauri::State<DocumentPath>) -> Result<(), String> {
    *state.0.lock().map_err(|e| e.to_string())? = None; Ok(())
}
#[tauri::command]
fn set_title(window: tauri::WebviewWindow, title: String) -> Result<(), String> {
    window.set_title(&title).map_err(|e| e.to_string())
}
#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.state::<QuitPermission>().0.store(true, Ordering::Relaxed);
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        .manage(DocumentPath::default())
        .manage(QuitPermission::default())
        .menu(|app| {
            let menu = tauri::menu::Menu::default(app)?;
            #[cfg(target_os = "macos")]
            if let Some(tauri::menu::MenuItemKind::Submenu(application_menu)) = menu.items()?.first() {
                // The predefined Cocoa Quit action calls terminate: directly. Route our
                // accelerator through the editor's Save / Discard / Cancel decision instead.
                let last = application_menu.items()?.len() - 1;
                application_menu.remove_at(last)?;
                application_menu.append(&tauri::menu::MenuItem::with_id(app, "request-quit", "Quit עורך נוסחי התפילה", true, Some("CmdOrCtrl+Q"))?)?;
            }
            Ok(menu)
        })
        .on_menu_event(|app, event| {
            if event.id().as_ref() == "request-quit" { let _ = app.emit("request-close", ()); }
        })
        .invoke_handler(tauri::generate_handler![open_recent_document,open_document, save_document, open_structure, export_structure, reset_document, set_title, quit_app])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close(); let _ = window.emit("request-close", ());
            }
        })
        .build(tauri::generate_context!())
        .expect("Could not start עורך נוסחי התפילה")
        .run(|app, event| {
            if let tauri::RunEvent::ExitRequested { api, .. } = event {
                if !app.state::<QuitPermission>().0.load(Ordering::Relaxed) {
                    api.prevent_exit(); let _ = app.emit("request-close", ());
                }
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn save_updates_the_same_unicode_file_without_losing_niqqud() {
        let directory = tempfile::tempdir().unwrap();
        let path = directory.path().join("נוסח ספרד.md");
        fs::write(&path, "ישן").unwrap();
        let content = "# תפילת העמידה\n\n## ברכת אבות\n\nבָּרוּךְ אַתָּה\n";
        write_document(&path, content).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), content);
        assert_eq!(fs::read_dir(directory.path()).unwrap().count(), 1);
    }

    #[test]
    fn failed_replacement_preserves_existing_destination_contents() {
        let directory = tempfile::tempdir().unwrap();
        let destination = directory.path().join("existing-directory");
        fs::create_dir(&destination).unwrap();
        fs::write(destination.join("keep.md"), "קיים").unwrap();
        assert!(write_document(&destination, "חדש").is_err());
        assert_eq!(fs::read_to_string(destination.join("keep.md")).unwrap(), "קיים");
        assert_eq!(fs::read_dir(directory.path()).unwrap().count(), 1);
    }
}
