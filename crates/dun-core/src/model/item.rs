//! Items, tags, presets and synced settings as the rest of the app sees them,
//! projected from registers.

use jiff::civil::{Date, Time};
use serde::{Deserialize, Serialize};

use crate::occurrence::Inputs;
use crate::quiet::QuietHours;
use crate::time::Timestamp;

use super::schedule::{Completion, Nag, Schedule, Snooze, TimerState};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ItemKind {
    Reminder,
    Recurring,
    Timer,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Created {
    pub at: Timestamp,
    pub kind: ItemKind,
    pub by: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ChimeRef {
    /// One of the chimes shipped with Dun (also available on Android).
    Bundled { id: String },
    /// A user-imported file, identified by content hash (desktop only).
    Custom { sha256: String, name: String },
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    pub id: String,
    pub created: Option<Created>,
    pub title: String,
    pub notes: String,
    pub tag: Option<String>,
    pub schedule: Option<Schedule>,
    pub timer: TimerState,
    pub nag: Nag,
    pub chime: Option<ChimeRef>,
    /// `None` means "use the default for this kind" (see [`Item::quiet_exempt`]).
    pub quiet_exempt_override: Option<bool>,
    pub completion: Completion,
    pub snooze: Option<Snooze>,
    pub deleted: bool,
    /// A timer started without setting one up: it isn't kept afterwards.
    pub transient: bool,
}

impl Item {
    pub fn new(id: impl Into<String>) -> Self {
        Item {
            id: id.into(),
            created: None,
            title: String::new(),
            notes: String::new(),
            tag: None,
            schedule: None,
            timer: TimerState::Idle,
            nag: Nag::default(),
            chime: None,
            quiet_exempt_override: None,
            completion: Completion::default(),
            snooze: None,
            deleted: false,
            transient: false,
        }
    }

    /// A one-off that is over: finished, stopped or dismissed. It stays in the
    /// store so an undo can bring it back, but no list shows it.
    pub fn retired(&self) -> bool {
        self.transient && (self.deleted || self.timer == TimerState::Idle)
    }

    pub fn kind(&self) -> ItemKind {
        match (&self.schedule, &self.created) {
            (Some(Schedule::OneOff { .. }), _) => ItemKind::Reminder,
            (Some(Schedule::Recurring { .. }), _) => ItemKind::Recurring,
            (Some(Schedule::Timer { .. }), _) => ItemKind::Timer,
            (None, Some(c)) => c.kind,
            (None, None) => ItemKind::Reminder,
        }
    }

    /// Whether this item rings through quiet hours. Timers do by default: a
    /// timer started at 23:30 is meant to go off.
    pub fn quiet_exempt(&self) -> bool {
        self.quiet_exempt_override
            .unwrap_or(self.kind() == ItemKind::Timer)
    }

    /// Items without a schedule (half-synced or corrupt) never ring.
    pub fn inputs(&self) -> Option<Inputs<'_>> {
        Some(Inputs {
            schedule: self.schedule.as_ref()?,
            timer: self.timer,
            completion: self.completion,
            snooze: self.snooze,
        })
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tag {
    pub id: String,
    pub name: String,
    /// CSS color, e.g. `#e0483e`.
    pub color: String,
    pub order: i64,
    pub deleted: bool,
}

/// A date to count the time until or since, like a birthday or the day
/// something started. It never rings; the UI does all the counting.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Countdown {
    pub id: String,
    pub title: String,
    pub notes: String,
    /// A civil date, so it means the same day in every time zone. `None`
    /// until the register arrives (or if a newer peer wrote something else).
    pub date: Option<Date>,
    /// Counted from midnight when unset.
    pub time: Option<Time>,
    pub repeat: CountdownRepeat,
    pub direction: CountDirection,
    pub display: CountdownDisplay,
    pub pinned: bool,
    pub deleted: bool,
}

impl Countdown {
    pub fn new(id: impl Into<String>) -> Self {
        Countdown {
            id: id.into(),
            title: String::new(),
            notes: String::new(),
            date: None,
            time: None,
            repeat: CountdownRepeat::None,
            direction: CountDirection::Auto,
            display: CountdownDisplay::default(),
            pinned: false,
            deleted: false,
        }
    }
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CountdownRepeat {
    #[default]
    None,
    Weekly,
    Monthly,
    Yearly,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CountDirection {
    /// Down to a date ahead, up from one behind; a repeat counts to the next.
    #[default]
    Auto,
    /// Down to the next occurrence.
    Until,
    /// Up from the latest occurrence.
    Since,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CountUnit {
    Years,
    Months,
    Weeks,
    Days,
    Hours,
    Minutes,
    Seconds,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CountdownSize {
    Large,
    #[default]
    Medium,
    Compact,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CountdownFill {
    #[default]
    Solid,
    Soft,
    Outline,
}

/// How a countdown looks. One register, so the whole look changes together;
/// every field has a default so a look written by another version still reads.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct CountdownDisplay {
    /// Legacy range, also maintained for peers without individual unit support.
    pub largest: CountUnit,
    pub smallest: CountUnit,
    /// Individually enabled units; `None` uses the legacy range.
    pub units: Option<Vec<CountUnit>>,
    /// "3 years 2 months" rather than "3y 2mo".
    pub long_units: bool,
    pub size: CountdownSize,
    /// An emoji or short text shown beside the title.
    pub icon: Option<String>,
    /// CSS color of the banner; `None` follows the theme.
    pub color: Option<String>,
    pub fill: CountdownFill,
    pub show_date: bool,
    /// For repeats: which occurrence this is, e.g. "65th".
    pub show_ordinal: bool,
    /// For repeats: how far through the current cycle.
    pub show_progress: bool,
    /// For repeats: also show the full duration since the original date.
    pub show_total: bool,
    /// Counting up, the date itself is day 1 rather than day 0.
    pub count_first_day: bool,
}

impl Default for CountdownDisplay {
    fn default() -> Self {
        CountdownDisplay {
            largest: CountUnit::Days,
            smallest: CountUnit::Days,
            units: None,
            long_units: true,
            size: CountdownSize::Medium,
            icon: None,
            color: None,
            fill: CountdownFill::Solid,
            show_date: true,
            show_ordinal: true,
            show_progress: false,
            show_total: false,
            count_first_day: false,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Preset {
    pub id: String,
    pub name: String,
    pub duration_ms: i64,
    pub nag: Nag,
    pub chime: Option<ChimeRef>,
    pub tag: Option<String>,
    pub order: i64,
    pub deleted: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HandoffSettings {
    pub enabled: bool,
    /// An unattended PC rings anyway this long after an item is due if the
    /// phone hasn't confirmed it is covering the ring.
    pub fail_loud_after_s: u32,
    /// Extra slack after the phone's expected next check-in.
    pub phone_grace_s: u32,
}

impl Default for HandoffSettings {
    fn default() -> Self {
        HandoffSettings {
            enabled: true,
            fail_loud_after_s: 120,
            phone_grace_s: 120,
        }
    }
}

/// Settings every device shares.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub quiet_hours: QuietHours,
    pub mute_until: Option<Timestamp>,
    pub nag_default: Nag,
    /// Time used when quick-add parses a date without a time ("tomorrow").
    pub date_only_time: Time,
    /// More newly-missed rings than this collapse into one summary.
    pub missed_summary_threshold: u32,
    pub handoff: HandoffSettings,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            quiet_hours: QuietHours::default(),
            mute_until: None,
            nag_default: Nag::default(),
            date_only_time: jiff::civil::time(9, 0, 0, 0),
            missed_summary_threshold: 3,
            handoff: HandoffSettings::default(),
        }
    }
}

/// Setting keys (the `field` of `setting/global` registers).
pub mod setting_key {
    pub const QUIET_HOURS: &str = "quietHours";
    pub const MUTE_UNTIL: &str = "muteUntil";
    pub const NAG_DEFAULT: &str = "nagDefault";
    pub const DATE_ONLY_TIME: &str = "dateOnlyTime";
    pub const MISSED_SUMMARY_THRESHOLD: &str = "missedSummaryThreshold";
    pub const HANDOFF: &str = "handoff";
}
