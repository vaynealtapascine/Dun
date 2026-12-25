// Mirrors the camelCase JSON produced by dun-core and the Tauri commands.
// Timestamps are UTC milliseconds; civil times are "HH:MM:SS" strings.

export type Ms = number;

export type Nag = { mode: "repeat"; intervalMin: number } | { mode: "once" };

export type ChimeRef = { kind: "bundled"; id: string } | { kind: "custom"; sha256: string; name: string };

export type IntervalUnit = "minutes" | "hours";

export type Rule =
  | { kind: "interval"; every: number; unit: IntervalUnit }
  | { kind: "daily"; every: number; times: string[] }
  | { kind: "weekly"; every: number; weekdays: number[]; times: string[] }
  | { kind: "monthly"; every: number; day: number; times: string[] }
  | { kind: "yearly"; month: number; day: number; times: string[] };

export type Recurrence = {
  rule: Rule;
  /** Civil date-time "YYYY-MM-DDTHH:MM:SS" of the first possible slot. */
  start: string;
  /** IANA zone, or null to follow this device's zone. */
  tz: string | null;
};

export type RepeatMode = "fromSchedule" | "afterCompletion";

export type Schedule =
  | { kind: "oneOff"; due: Ms }
  | { kind: "recurring"; recurrence: Recurrence; mode: RepeatMode; effectiveFrom: Ms }
  | { kind: "timer"; durationMs: number };

export type TimerState = { state: "idle" } | { state: "running"; endAt: Ms } | { state: "paused"; remainingMs: number };

export type Completion = { through: Ms | null; doneAt: Ms | null; gen: number };

export type Snooze = { occurrence: Ms; until: Ms; count: number };

export type ItemKind = "reminder" | "recurring" | "timer";

export type StatusView =
  | { kind: "due"; occurrence: Ms; firstMissed: Ms | null; missedCount: number; ringsAt: Ms; snoozed: boolean }
  | { kind: "upcoming"; at: Ms }
  | { kind: "idle" }
  | { kind: "unscheduled" };

export type Hold = "quiet" | "mute" | "handoff";

export type ItemView = {
  id: string;
  created: { at: Ms; kind: ItemKind; by: string } | null;
  title: string;
  notes: string;
  tag: string | null;
  schedule: Schedule | null;
  timer: TimerState;
  nag: Nag;
  chime: ChimeRef | null;
  quietExemptOverride: boolean | null;
  completion: Completion;
  snooze: Snooze | null;
  deleted: boolean;
  transient: boolean;
  kind: ItemKind;
  quietExempt: boolean;
  status: StatusView;
  ring: { alerts: number; nextAlertAt: Ms | null; held: Hold | null } | null;
};

export type Tag = { id: string; name: string; color: string; order: number; deleted: boolean };

export type Preset = {
  id: string;
  name: string;
  durationMs: number;
  nag: Nag;
  chime: ChimeRef | null;
  tag: string | null;
  order: number;
  deleted: boolean;
};

export type CountdownRepeat = "none" | "weekly" | "monthly" | "yearly";
export type CountDirection = "auto" | "until" | "since";
export type CountUnit = "years" | "months" | "weeks" | "days" | "hours" | "minutes" | "seconds";
export type CountdownSize = "large" | "medium" | "compact";
export type CountdownFill = "solid" | "soft" | "outline";

export type CountdownDisplay = {
  largest: CountUnit;
  smallest: CountUnit;
  /** Individually enabled units; absent/null uses the legacy range. */
  units?: CountUnit[] | null;
  longUnits: boolean;
  size: CountdownSize;
  icon: string | null;
  color: string | null;
  fill: CountdownFill;
  showDate: boolean;
  showOrdinal: boolean;
  showProgress: boolean;
  /** Also count the full duration from the original date of a repeat. */
  showTotal?: boolean;
  countFirstDay: boolean;
};

export type CountdownDraft = {
  title: string;
  notes: string;
  /** "YYYY-MM-DD" */
  date: string;
  /** "HH:MM:SS"; counted from midnight when null. */
  time: string | null;
  repeat: CountdownRepeat;
  direction: CountDirection;
  display: CountdownDisplay;
  pinned: boolean;
};

export type Countdown = CountdownDraft & { id: string; deleted: boolean };

export type QuietHours = { enabled: boolean; start: string; end: string };

export type HandoffSettings = { enabled: boolean; failLoudAfterS: number; phoneGraceS: number };

export type Settings = {
  quietHours: QuietHours;
  muteUntil: Ms | null;
  nagDefault: Nag;
  dateOnlyTime: string;
  missedSummaryThreshold: number;
  handoff: HandoffSettings;
};

export type Snapshot = {
  archived?: ItemView[];
  now: Ms;
  tz: string;
  deviceId: string;
  items: ItemView[];
  tags: Tag[];
  presets: Preset[];
  countdowns: Countdown[];
  settings: Settings;
  summary: string[];
};

export type HistoryKind = "done" | "undo" | "restart";

export type HistoryRow = {
  id: string;
  itemId: string;
  kind: HistoryKind;
  occurrence: Ms | null;
  at: Ms;
  snoozeCount: number;
  title: string;
  refId: string | null;
  prevCompletion: Completion | null;
  device: string;
};

export type LocalSettings = {
  chime: ChimeRef;
  volume: number;
  hotkey: string;
  autostart: boolean;
  idleThresholdS: number;
  theme: "system" | "light" | "dark";
  /** Sounds imported on this device. */
  customSounds: ChimeRef[];
};

export type PeerView = {
  deviceId: string;
  name: string;
  /** Another PC, which syncs both ways; otherwise a phone. */
  isPc: boolean;
  pairedAt: Ms;
  lastSeenAt: Ms | null;
};

export type PairingView = {
  code: string;
  expiresAt: Ms;
  triesLeft: number;
  /** The text behind the QR code, for pasting. */
  uri: string;
  qrSvg: string;
};

export type SyncStatus = {
  enabled: boolean;
  listening: boolean;
  port: number;
  addrs: string[];
  fingerprint: string;
  peers: PeerView[];
  pairing: PairingView | null;
  /** Connected networks Windows treats as Public, where it blocks the phone. */
  publicNetworks: string[];
};

export type ImportReport = {
  registersChanged: number;
  historyAdded: number;
  deleted: number;
  localSettings: number;
};

export type ItemDraft = {
  title: string;
  notes: string;
  tag: string | null;
  schedule: Schedule;
  nag: Nag | null;
  chime: ChimeRef | null;
  quietExempt: boolean | null;
  startTimer: boolean;
  /** Timers only: a one-off, gone once it is over unless it gets a name. */
  transient?: boolean;
};

export type PresetDraft = {
  name: string;
  durationMs: number;
  nag: Nag | null;
  chime: ChimeRef | null;
  tag: string | null;
  order: number;
};

export type ChimeOption = { chime: ChimeRef; label: string };
