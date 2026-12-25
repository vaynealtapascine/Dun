mod deep_links;
pub mod mobile;

#[cfg(target_os = "android")]
mod android_jni;

#[cfg(desktop)]
pub mod app_core;
#[cfg(desktop)]
mod commands;
#[cfg(desktop)]
pub mod desktop;

#[tauri::command]
fn app_version() -> String {
    format!("v{}", env!("CARGO_PKG_VERSION"))
}

#[tauri::command]
fn open_source<R: tauri::Runtime>(app: tauri::AppHandle<R>, url: String) -> Result<(), String> {
    use tauri_plugin_opener::OpenerExt;
    if !(url.starts_with("https://") || url.starts_with("http://"))
        || url.chars().any(char::is_control)
    {
        return Err("Only web links can be opened".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| e.to_string())
}

#[cfg(desktop)]
pub fn run() {
    use std::sync::{Arc, Mutex};
    use tauri::Manager;

    // The elevated helper run does one job and exits; no window, no engine.
    let args: Vec<String> = std::env::args().collect();
    if let Some(port) = desktop::firewall::setup_request(&args) {
        let code = match desktop::firewall::apply(port) {
            Ok(()) => 0,
            Err(e) => {
                eprintln!("firewall: {e}");
                1
            }
        };
        std::process::exit(code);
    }

    let (tx, rx) = std::sync::mpsc::channel::<desktop::scheduler_loop::Msg>();
    // Register for toast clicks before anything else so a click that launched
    // this process is delivered.
    #[cfg(windows)]
    desktop::toasts::init(tx.clone());

    // `dun.exe --quick-add` from a shortcut usually just hands off to the
    // running Dun. This process was started by the user so it may take the
    // foreground; pass that right on, or the bar would open behind other windows.
    #[cfg(windows)]
    if desktop::window::wants_quick_add(&std::env::args().collect::<Vec<_>>()) {
        use windows::Win32::UI::WindowsAndMessaging::{AllowSetForegroundWindow, ASFW_ANY};
        let _ = unsafe { AllowSetForegroundWindow(ASFW_ANY) };
    }

    tauri::Builder::default()
        // Must be the first plugin: a second launch just brings Dun forward.
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            if argv.iter().any(|a| a == "--apps-on") {
                use tauri::Manager;
                let hub = app.state::<std::sync::Arc<desktop::integrations::IntegrationHub>>();
                if let Err(e) = hub.inner().set_enabled(true) {
                    eprintln!("app connections: {e}");
                }
            }
            if desktop::window::wants_quick_add(&argv) {
                desktop::quickadd::show(app);
            } else {
                desktop::window::show_main(app);
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--hidden"]),
        ))
        .plugin(tauri_plugin_dialog::init())
        .plugin(desktop::hotkey::plugin())
        .plugin(tauri_plugin_dun_android::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .manage(deep_links::Pending::default())
        .manage(desktop::hotkey::HotkeyStatus::default())
        .setup(move |app| {
            let dir = app.path().app_data_dir()?;
            let core = Arc::new(app_core::AppCore::open(&dir)?);
            let wake_tx = Mutex::new(tx);
            core.set_wake(move || {
                let _ = wake_tx
                    .lock()
                    .unwrap_or_else(|p| p.into_inner())
                    .send(desktop::scheduler_loop::Msg::Wake);
            });
            app.manage(core.clone());
            let api_core = core.clone();
            let api_app = app.handle().clone();
            let integrations =
                desktop::integrations::IntegrationHub::new(core.clone(), move || {
                    commands::changed(&api_app, &api_core);
                })?;
            if std::env::args().any(|a| a == "--apps-on") {
                integrations.set_enabled(true)?;
            }
            app.manage(integrations);
            if std::env::args().any(|a| a == "--dev-seed")
                || std::env::var_os("DUN_DEV_SEED").is_some()
            {
                core.dev_seed();
            }

            let local = core.local_settings();
            desktop::window::apply_theme(app.handle(), &local.theme);
            desktop::sync_autostart(app.handle(), local.autostart);
            desktop::tray::create(app.handle())?;
            desktop::quickadd::setup(app.handle())?;
            desktop::hotkey::register_saved(app.handle(), &local.hotkey);
            if let Some(main) = app.get_webview_window("main") {
                desktop::window::keep_alive_on_close(&main);
                let args: Vec<String> = std::env::args().collect();
                if desktop::window::wants_quick_add(&args) {
                    desktop::quickadd::show(app.handle());
                } else if !desktop::window::launched_hidden(&args) {
                    main.show()?;
                }
            }

            let sync = desktop::sync::SyncHub::new(app.handle().clone(), core.clone())?;
            // Debug builds only: `--sync-on` turns sync on without the firewall
            // prompt, so a phone reached over `adb reverse` (loopback, which the
            // firewall never sees) can be tested without a UAC click.
            let dev_sync = cfg!(debug_assertions) && std::env::args().any(|a| a == "--sync-on");
            let started = if dev_sync {
                sync.set_enabled(true, true)
            } else if sync.enabled() {
                sync.start().map(|_| ())
            } else {
                Ok(())
            };
            if let Err(e) = started {
                eprintln!("sync: {e}");
            }
            // The invite is otherwise only on screen, as a QR code and six
            // digits; printing it lets a test pair a device without a person.
            if dev_sync {
                match sync.open_pairing() {
                    Ok(view) => eprintln!("sync: pairing invite {}", view.uri),
                    Err(e) => eprintln!("sync: {e}"),
                }
            }
            app.manage(sync.clone());
            sync.spawn_pc_sync();

            let audio = desktop::audio::Audio::start(dir.join("sounds"));
            app.manage(audio.clone());
            let tray = Arc::new(Mutex::new(desktop::scheduler_loop::TrayStatus::default()));
            let tray_core = core.clone();
            desktop::scheduler_loop::spawn(
                app.handle().clone(),
                core,
                audio,
                rx,
                tray,
                sync,
                move |app, status| {
                    desktop::tray::update(app, status, tray_core.now(), &tray_core.tz());
                },
            );
            deep_links::setup(app.handle())?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_version,
            deep_links::take_deep_link,
            open_source,
            commands::get_snapshot,
            commands::create_item,
            commands::preview_schedule,
            commands::update_item,
            commands::delete_item,
            commands::mark_done,
            commands::snooze,
            commands::snooze_all,
            commands::undo,
            commands::get_history,
            commands::timer_action,
            commands::set_full_screen,
            commands::save_preset,
            commands::delete_preset,
            commands::start_preset,
            commands::save_tag,
            commands::delete_tag,
            commands::save_countdown,
            commands::delete_countdown,
            commands::set_setting,
            commands::mute,
            commands::get_local_settings,
            commands::set_local_settings,
            commands::list_chimes,
            commands::play_chime,
            commands::hotkey_status,
            commands::quickadd_hide,
            commands::quickadd_fit,
            commands::quickadd_open_form,
            commands::backup_export,
            commands::backup_import,
            commands::import_sound,
            commands::sync_status,
            commands::sync_set_enabled,
            commands::pairing_open,
            commands::pairing_close,
            commands::pairing_join,
            commands::forget_peer,
            commands::integration_status,
            commands::integration_set_enabled,
            commands::integration_rotate_token,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Dun");
}

#[cfg(mobile)]
#[tauri::mobile_entry_point]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dun_android::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .manage(deep_links::Pending::default())
        .setup(|app| deep_links::setup(app.handle()))
        .invoke_handler(tauri::generate_handler![
            app_version,
            deep_links::take_deep_link,
            open_source,
            mobile::commands::get_snapshot,
            mobile::commands::create_item,
            mobile::commands::preview_schedule,
            mobile::commands::update_item,
            mobile::commands::delete_item,
            mobile::commands::mark_done,
            mobile::commands::snooze,
            mobile::commands::snooze_all,
            mobile::commands::undo,
            mobile::commands::get_history,
            mobile::commands::timer_action,
            mobile::commands::leave_app,
            mobile::commands::set_full_screen,
            mobile::commands::share_picture,
            mobile::commands::save_preset,
            mobile::commands::delete_preset,
            mobile::commands::start_preset,
            mobile::commands::save_tag,
            mobile::commands::delete_tag,
            mobile::commands::save_countdown,
            mobile::commands::delete_countdown,
            mobile::commands::set_setting,
            mobile::commands::mute,
            mobile::commands::set_chime,
            mobile::commands::sync_status,
            mobile::commands::sync_now,
            mobile::commands::install_update,
            mobile::commands::pair_with_pc,
            mobile::commands::forget_pc,
            mobile::commands::setup_status,
            mobile::commands::open_setting,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Dun");
}
