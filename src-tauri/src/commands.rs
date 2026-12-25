//! Tauri commands for the UI. Every mutating command wakes the scheduler and
//! pushes a fresh snapshot to all windows via the `state-changed` event.

use std::sync::Arc;

use dun_core::actions::{CountdownDraft, ItemDraft, PresetDraft};
use dun_core::engine::Engine;
use dun_core::model::item::setting_key;
use dun_core::model::{HandoffSettings, Nag};
use dun_core::quiet::QuietHours;
use dun_core::sync::HistoryRow;
use dun_core::time::Timestamp;
use serde::de::DeserializeOwned;
use tauri::{AppHandle, Emitter, Runtime, State};

use crate::app_core::{AppCore, LocalSettings};

pub const STATE_CHANGED: &str = "state-changed";

type Core<'a> = State<'a, Arc<AppCore>>;
type CmdResult<T> = Result<T, String>;

type Integrations<'a> = State<'a, Arc<crate::desktop::integrations::IntegrationHub>>;

#[tauri::command]
pub fn integration_status(hub: Integrations<'_>) -> crate::desktop::integrations::Status {
    hub.status()
}

#[tauri::command]
pub fn integration_set_enabled(
    hub: Integrations<'_>,
    enabled: bool,
) -> CmdResult<crate::desktop::integrations::Status> {
    hub.inner().set_enabled(enabled)
}

#[tauri::command]
pub fn integration_rotate_token(
    hub: Integrations<'_>,
) -> CmdResult<crate::desktop::integrations::Status> {
    hub.rotate_token()
}

/// Runs a mutation with the engine, then notifies the scheduler and the UI.
fn mutate<R: Runtime, T>(
    app: &AppHandle<R>,
    core: &AppCore,
    f: impl FnOnce(
        &mut Engine,
        Timestamp,
        &dun_core::time::TimeZone,
    ) -> Result<T, dun_core::engine::EngineError>,
) -> CmdResult<T> {
    let (now, tz) = (core.now(), core.tz());
    let out = {
        let mut engine = core.engine();
        f(&mut engine, now, &tz).map_err(|e| e.to_string())?
    };
    changed(app, core);
    Ok(out)
}

pub fn changed<R: Runtime>(app: &AppHandle<R>, core: &AppCore) {
    core.wake_scheduler();
    let _ = app.emit(STATE_CHANGED, core.snapshot_json());
}

#[tauri::command]
pub fn get_snapshot(core: Core<'_>) -> serde_json::Value {
    core.snapshot_json()
}

#[tauri::command]
pub fn create_item<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    draft: ItemDraft,
) -> CmdResult<String> {
    mutate(&app, &core, |e, now, _| e.create_item(now, draft))
}

/// When a draft would next ring (up to 3 times), validated like a save.
#[tauri::command]
pub fn preview_schedule(core: Core<'_>, draft: ItemDraft) -> CmdResult<Vec<Timestamp>> {
    dun_core::actions::preview(&draft, core.now(), &core.tz(), 3).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn update_item<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: String,
    draft: ItemDraft,
) -> CmdResult<()> {
    mutate(&app, &core, |e, now, _| e.update_item(now, &id, draft))
}

#[tauri::command]
pub fn delete_item<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: String,
    deleted: bool,
) -> CmdResult<()> {
    mutate(&app, &core, |e, now, _| e.set_deleted(now, &id, deleted))
}

#[tauri::command]
pub fn mark_done<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: String,
    occurrence: Option<Timestamp>,
) -> CmdResult<()> {
    mutate(&app, &core, |e, now, tz| e.done(now, tz, &id, occurrence))
}

#[tauri::command]
pub fn snooze<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: String,
    occurrence: Option<Timestamp>,
    minutes: u32,
) -> CmdResult<()> {
    mutate(&app, &core, |e, now, tz| {
        e.snooze(now, tz, &id, occurrence, minutes)
    })
}

#[tauri::command]
pub fn snooze_all<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    ids: Vec<String>,
    minutes: u32,
) -> CmdResult<()> {
    mutate(&app, &core, |e, now, tz| {
        e.snooze_many(now, tz, &ids, minutes)
    })
}

#[tauri::command]
pub fn undo<R: Runtime>(app: AppHandle<R>, core: Core<'_>, history_id: String) -> CmdResult<()> {
    mutate(&app, &core, |e, now, _| e.undo(now, &history_id))
}

#[tauri::command]
pub fn get_history(
    core: Core<'_>,
    item_id: Option<String>,
    before: Option<Timestamp>,
    limit: Option<usize>,
) -> CmdResult<Vec<HistoryRow>> {
    core.engine()
        .history(item_id.as_deref(), before, limit.unwrap_or(100).min(1_000))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn timer_action<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: String,
    action: String,
) -> CmdResult<()> {
    mutate(&app, &core, |e, now, _| match action.as_str() {
        "start" => e.start_timer(now, &id),
        "pause" => e.pause_timer(now, &id),
        "resume" => e.resume_timer(now, &id),
        "reset" => e.reset_timer(now, &id),
        "addMinute" => e.add_time(now, &id, dun_core::time::MINUTE),
        _ => Err(dun_core::actions::ActionError::NotATimer.into()),
    })
}

/// Gives a timer the whole monitor, or the window back.
#[tauri::command]
pub fn set_full_screen<R: Runtime>(window: tauri::WebviewWindow<R>, on: bool) -> CmdResult<()> {
    window.set_fullscreen(on).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_preset<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: Option<String>,
    draft: PresetDraft,
) -> CmdResult<String> {
    mutate(&app, &core, |e, now, _| {
        e.save_preset(now, id.as_deref(), draft)
    })
}

#[tauri::command]
pub fn delete_preset<R: Runtime>(app: AppHandle<R>, core: Core<'_>, id: String) -> CmdResult<()> {
    mutate(&app, &core, |e, now, _| e.delete_preset(now, &id))
}

#[tauri::command]
pub fn start_preset<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: String,
) -> CmdResult<String> {
    mutate(&app, &core, |e, now, _| e.start_preset(now, &id))
}

#[tauri::command]
pub fn save_tag<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: Option<String>,
    name: String,
    color: String,
    order: i64,
) -> CmdResult<String> {
    mutate(&app, &core, |e, now, _| {
        e.save_tag(now, id.as_deref(), &name, &color, order)
    })
}

#[tauri::command]
pub fn delete_tag<R: Runtime>(app: AppHandle<R>, core: Core<'_>, id: String) -> CmdResult<()> {
    mutate(&app, &core, |e, now, _| e.delete_tag(now, &id))
}

#[tauri::command]
pub fn save_countdown<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: Option<String>,
    draft: CountdownDraft,
) -> CmdResult<String> {
    mutate(&app, &core, |e, now, _| {
        e.save_countdown(now, id.as_deref(), draft)
    })
}

#[tauri::command]
pub fn delete_countdown<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    id: String,
) -> CmdResult<()> {
    mutate(&app, &core, |e, now, _| e.delete_countdown(now, &id))
}

fn parse<T: DeserializeOwned>(value: serde_json::Value) -> CmdResult<T> {
    serde_json::from_value(value).map_err(|e| format!("invalid setting value: {e}"))
}

/// Updates one synced setting. Values are validated by parsing them into the
/// setting's real type before anything is written.
#[tauri::command]
pub fn set_setting<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    key: String,
    value: serde_json::Value,
) -> CmdResult<()> {
    let value = match key.as_str() {
        setting_key::QUIET_HOURS => serde_json::to_value(parse::<QuietHours>(value)?),
        setting_key::NAG_DEFAULT => serde_json::to_value(parse::<Nag>(value)?),
        setting_key::DATE_ONLY_TIME => serde_json::to_value(parse::<jiff::civil::Time>(value)?),
        setting_key::MISSED_SUMMARY_THRESHOLD => serde_json::to_value(parse::<u32>(value)?),
        setting_key::HANDOFF => serde_json::to_value(parse::<HandoffSettings>(value)?),
        other => return Err(format!("unknown setting '{other}'")),
    }
    .map_err(|e| e.to_string())?;
    mutate(&app, &core, |e, now, _| e.set_setting(now, &key, value))
}

#[tauri::command]
pub fn mute<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    minutes: Option<u32>,
    until_tomorrow: bool,
) -> CmdResult<()> {
    mutate(&app, &core, |e, now, tz| match (minutes, until_tomorrow) {
        (_, true) => e.mute_until_tomorrow(now, tz),
        (Some(m), false) => e.mute_for(now, m),
        (None, false) => e.unmute(now),
    })
}

#[derive(serde::Serialize)]
pub struct ChimeOption {
    chime: dun_core::model::ChimeRef,
    label: String,
}

#[tauri::command]
pub fn list_chimes(core: Core<'_>) -> Vec<ChimeOption> {
    let bundled = crate::desktop::audio::BUNDLED
        .iter()
        .map(|(id, label, _)| ChimeOption {
            chime: dun_core::model::ChimeRef::Bundled { id: id.to_string() },
            label: label.to_string(),
        });
    let custom = core
        .local_settings()
        .custom_sounds
        .into_iter()
        .map(|chime| {
            let label = match &chime {
                dun_core::model::ChimeRef::Custom { name, .. } => name.clone(),
                dun_core::model::ChimeRef::Bundled { id } => id.clone(),
            };
            ChimeOption { chime, label }
        });
    bundled.chain(custom).collect()
}

#[tauri::command]
pub fn play_chime(
    core: Core<'_>,
    audio: State<'_, crate::desktop::audio::Audio>,
    chime: Option<dun_core::model::ChimeRef>,
) {
    let local = core.local_settings();
    audio.play(chime.as_ref(), &local.chime, local.volume);
}

#[tauri::command]
pub fn get_local_settings(core: Core<'_>) -> LocalSettings {
    core.local_settings()
}

#[tauri::command]
pub fn set_local_settings<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    settings: LocalSettings,
) -> CmdResult<()> {
    if !(0.0..=1.0).contains(&settings.volume) {
        return Err("volume must be between 0 and 1".into());
    }
    if !["system", "light", "dark"].contains(&settings.theme.as_str()) {
        return Err("theme must be system, light or dark".into());
    }
    let previous = core.local_settings();
    if previous.hotkey != settings.hotkey {
        // Refuse the whole change if the new shortcut can't be registered,
        // so the saved value always matches what's active.
        crate::desktop::hotkey::apply(&app, &previous.hotkey, &settings.hotkey)?;
        crate::desktop::hotkey::set_status(&app, None);
    }
    core.set_local_settings(&settings)?;
    crate::desktop::window::apply_theme(&app, &settings.theme);
    crate::desktop::sync_autostart(&app, settings.autostart);
    let _ = app.emit("local-settings-changed", &settings);
    core.wake_scheduler();
    Ok(())
}

/// Why the saved quick-add shortcut isn't active (e.g. another app owns it).
#[tauri::command]
pub fn hotkey_status(status: State<'_, crate::desktop::hotkey::HotkeyStatus>) -> Option<String> {
    status.0.lock().unwrap_or_else(|p| p.into_inner()).clone()
}

#[tauri::command]
pub fn quickadd_hide<R: Runtime>(app: AppHandle<R>) {
    crate::desktop::quickadd::hide(&app);
}

#[tauri::command]
pub fn quickadd_fit<R: Runtime>(app: AppHandle<R>, height: f64) {
    crate::desktop::quickadd::fit(&app, height);
}

/// "More" in the quick-add window: continue in the main window's form.
#[tauri::command]
pub fn quickadd_open_form<R: Runtime>(app: AppHandle<R>, draft: serde_json::Value) {
    crate::desktop::quickadd::hide(&app);
    crate::desktop::window::show_main(&app);
    let _ = app.emit_to("main", "open-form", draft);
}

// ---- backup and sounds (native dialogs; async so the blocking dialog never
// runs on the main thread) ----

use dun_core::backup::{ImportMode, ImportReport};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

/// Writes a JSON backup wherever the user picks. Returns the path, or None if
/// they cancelled.
#[tauri::command]
pub async fn backup_export<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
) -> CmdResult<Option<String>> {
    let (now, tz) = (core.now(), core.tz());
    let suggested = format!("dun-backup-{}.json", now.to_zoned(&tz).strftime("%Y-%m-%d"));
    let Some(file) = app
        .dialog()
        .file()
        .add_filter("Dun backup", &["json"])
        .set_file_name(suggested)
        .blocking_save_file()
    else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    let json = {
        let engine = core.engine();
        let backup = engine.export_backup(now).map_err(|e| e.to_string())?;
        serde_json::to_string_pretty(&backup).map_err(|e| e.to_string())?
    };
    std::fs::write(&path, json).map_err(|e| format!("{}: {e}", path.display()))?;
    Ok(Some(path.display().to_string()))
}

/// Restores a backup. "merge" keeps whatever is newer on either side;
/// "replace" makes this device (and its peers) match the file, so it asks
/// first.
#[tauri::command]
pub async fn backup_import<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
    mode: String,
) -> CmdResult<Option<ImportReport>> {
    let mode = match mode.as_str() {
        "merge" => ImportMode::Merge,
        "replace" => ImportMode::Replace,
        other => return Err(format!("unknown import mode '{other}'")),
    };
    let Some(file) = app
        .dialog()
        .file()
        .add_filter("Dun backup", &["json"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    let text = std::fs::read_to_string(&path).map_err(|e| format!("{}: {e}", path.display()))?;
    let backup = dun_core::backup::parse(&text).map_err(|e| e.to_string())?;

    if mode == ImportMode::Replace {
        let confirmed = app
            .dialog()
            .message(format!(
                "Replace everything on this device with the {} reminders in this backup?\n\nAnything not in the file is deleted here and on your phone.",
                backup.registers.iter().filter(|r| r.field == "created").count()
            ))
            .title("Replace from backup")
            .kind(MessageDialogKind::Warning)
            .buttons(MessageDialogButtons::OkCancelCustom(
                "Replace".into(),
                "Cancel".into(),
            ))
            .blocking_show();
        if !confirmed {
            return Ok(None);
        }
    }

    let now = core.now();
    let report = {
        let mut engine = core.engine();
        engine
            .import_backup(now, &backup, mode)
            .map_err(|e| e.to_string())?
    };
    changed(&app, &core);
    Ok(Some(report))
}

/// Copies a sound file into Dun's sounds folder and remembers it for the
/// chime pickers.
#[tauri::command]
pub async fn import_sound<R: Runtime>(
    app: AppHandle<R>,
    core: Core<'_>,
) -> CmdResult<Option<dun_core::model::ChimeRef>> {
    let Some(file) = app
        .dialog()
        .file()
        .add_filter("Sound", crate::desktop::audio::IMPORT_EXTENSIONS)
        .blocking_pick_file()
    else {
        return Ok(None);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    let chime = crate::desktop::audio::import(&path, &core.data_dir().join("sounds"))?;

    let mut settings = core.local_settings();
    if !settings.custom_sounds.contains(&chime) {
        settings.custom_sounds.push(chime.clone());
        core.set_local_settings(&settings)?;
        let _ = app.emit("local-settings-changed", &settings);
    }
    Ok(Some(chime))
}

// ---- sync ----

use crate::desktop::sync::{PairingView, SyncHub, SyncStatus};

type Hub<'a, R> = State<'a, Arc<SyncHub<R>>>;

#[tauri::command]
pub fn sync_status<R: Runtime>(_app: AppHandle<R>, hub: Hub<'_, R>) -> SyncStatus {
    hub.status()
}

/// Starts or stops listening for other devices.
#[tauri::command]
pub fn sync_set_enabled<R: Runtime>(
    _app: AppHandle<R>,
    hub: Hub<'_, R>,
    enabled: bool,
    skip_firewall: Option<bool>,
) -> CmdResult<()> {
    hub.set_enabled(enabled, skip_firewall.unwrap_or(false))
}

/// Opens the Pairing dialog: a code and QR good for five minutes.
#[tauri::command]
pub fn pairing_open<R: Runtime>(_app: AppHandle<R>, hub: Hub<'_, R>) -> CmdResult<PairingView> {
    hub.open_pairing()
}

#[tauri::command]
pub fn pairing_close<R: Runtime>(_app: AppHandle<R>, hub: Hub<'_, R>) {
    hub.close_pairing();
}

/// Pairs with another PC from its pairing invite, so the two sync both ways.
/// Blocking network work, so it runs off the main thread.
#[tauri::command]
pub async fn pairing_join<R: Runtime>(
    _app: AppHandle<R>,
    hub: Hub<'_, R>,
    invite: String,
) -> CmdResult<String> {
    let hub = Arc::clone(&hub);
    tauri::async_runtime::spawn_blocking(move || hub.join(&invite))
        .await
        .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn forget_peer<R: Runtime>(
    _app: AppHandle<R>,
    hub: Hub<'_, R>,
    device_id: String,
) -> CmdResult<()> {
    hub.forget_peer(&device_id)
}
