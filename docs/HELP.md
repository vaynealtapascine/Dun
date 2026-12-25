# Dun: how it works

Dun holds reminders and countdown timers, and when one comes due it **keeps
nagging until you mark it done**. That is the whole idea: a notification you
ignore is a notification that comes straight back.

## Adding things

Type what you want and Dun works out what you mean, showing a preview before you
commit:

| You type | You get |
|---|---|
| `Laundry in 45m` | a 45-minute timer, started |
| `Bread in 1h 30m`, `Tea for 4 min`, `Nap in half an hour` | the same, other ways |
| `Pay rent tomorrow at 9` | a one-off reminder |
| `Gym every mon, wed and fri at 7am` | a repeating reminder |
| `Water cactus every other day at 8` | every second day |
| `Stand up every 45 minutes` | an interval repeat, starting on the next minute |
| `Rent monthly on the 1st at 10am` | monthly |
| `Mum's birthday every year on Mar 3` | yearly |
| `Take pill every 8 hours after I finish` | the next one is counted from when you tap Done |
| `Bins #home tomorrow` | tagged |
| `Laundry in 45m nag 5m` | nags every 5 minutes instead of every minute |
| `FYI meeting tomorrow at 2pm ring once` | rings once and stops |

A date with no time uses 9:00 by default. If a time has already passed today,
Dun rolls it to tomorrow. Anything it can't place stays as the title, and
**More** opens the full form.

On the PC the box is at the top of the window. On a phone, tap **Add reminder** on
the **Reminders** tab; the arrow beside it goes straight to the full form.

## Timers

- **Drag the New timer button** to the left for a quick one-off: let go at the
  time you want, or on the ✕ to change your mind. A one-off disappears when it's
  done. Give it a name (the pencil) to keep it.
- **Tap New timer** for a named one, up to 9999 hours. The arrow beside it starts
  a preset; **Edit** in that menu changes or adds one.
- **Tap a running timer** to fill the screen, upright or sideways. The controls
  step aside after three seconds and come back with a touch. The screen stays on
  while it's open.
- The clock with a plus adds a minute.

## Reminders from other apps

On the PC, **Settings → App connections** lets Memos, Arbor and other apps send
reminders and start timers. Keep Dun running in its tray. These items sync to the
paired phone normally. Open an imported item's form and use **Open in Memos** or
**Open in Arbor** to return to its source.

The original Memos account's existing reminder tags send each due occurrence to
Dun. Arbor's item menu has **Remind me in Dun…** to pick a time. Reminders remain
independent: finishing an Arbor item does not stop a Dun reminder. See
[App connections](APP-API.md) for connection setup, retries and key rotation.

On the PC, **Ctrl+Alt+N** (change it in **Settings → This PC**) opens a quick-add bar
wherever you are.

## When something rings

- **Windows** shows a notification with **Done · +1m · +5m · +15m** and plays a
  chime. Each nag replaces the last one rather than stacking, and Done makes it
  disappear — including from Action Center, even if Dun has been quit.
- **Android** shows the same thing with **Done · +5m · +15m**. Swiping it away
  is not "done": it will be back at the next nag.

Marking something done from a notification works even when Dun isn't running.

If a reminder was due while the device was asleep or off, it rings as soon as
the device is back and says so — "missed at 4:05 PM", or "missed 3 times since
4:05 PM" for a repeat that came round more than once. If more than three things
are newly missed, the two newest ring on their own and the rest are collapsed
into one summary you can snooze in a single tap.

## PCs and phone together

Pair them and they all show one list, syncing directly over your network —
nothing goes to a server on the internet.

1. On the PC: **Settings → Sync**, turn it on (Windows asks once for permission
   to accept connections), then **Pair a device** and **Copy link**.
2. On the phone: **Settings → Sync**, paste the link and tap **Pair**. The QR code
   holds the same link.

The code is good for five minutes and works once.

**More than one PC.** Turn sync on on the second PC too, choose **Join another
PC**, and paste the link from the first PC's **Pair a device** window. Either PC can then reach the other, and every PC passes
everything on, so a third PC only needs pairing with one that's already set up.
The phone only needs pairing with one PC.

**Which one rings?** Whichever is more likely to reach you:

- You're at a PC → that PC rings. PCs nobody is at, and the phone, stay quiet.
- You're at two PCs at once → both ring.
- You're away from every PC (locked, or idle for more than five minutes) → the
  phone rings.
- The phone can't be reached, or hasn't confirmed it is covering the reminder →
  the PCs ring anyway, two minutes after the item was due, or two minutes after
  you left the last PC. Dun would rather be annoying than silent.

Done anywhere stops the PCs within seconds. Done on a PC clears the phone by its
next nag.

### If a device never gets through

- **Windows firewall.** Dun adds its own rule, but only for networks Windows
  considers *private*. If Settings says your network is set to Public, open
  Windows' network settings and change it to Private — otherwise Windows blocks
  the connection no matter what Dun does.
- Both devices need to be on the same network. Away from home, install
  Tailscale on both and they'll find each other through it.

## Quiet hours, mute and sounds

- **Quiet hours** hold reminders silently overnight and let them through when
  the window ends. Timers are exempt by default; any item can be set to ring
  anyway.
- **Mute** for 15 minutes, an hour, or until tomorrow, from the tray or
  **Settings → Mute**. The first alert still appears silently so nothing is lost, and mute
  applies to both devices.
- Each item can have **its own chime**, or use the default. On the PC you can
  import your own WAV, MP3 or OGG. On the phone the four bundled chimes are
  notification channels. Timers play a short alarm chime at each nag using the
  phone's alarm volume, including in silent and vibrate mode. Ordinary reminders
  use notification sound. Dun's mute and PC handoff still keep either kind quiet.
  Disabling a timer's notification channel or choosing no sound keeps it quiet.
  Do Not Disturb is separate from silent mode: allow alarms in the active mode.

## Keeping Dun alive

**Windows.** Dun starts at login (**Settings → This PC**) and lives in the tray. Closing the
window hides it; **Quit** from the tray menu is the real exit. The tray icon
shows a badge while something is ringing, and its tooltip says what's next.

**Android.** If something could stop Dun ringing, **Settings** says so at the top;
tap **Fix**. The same list is always at **Settings → Alerts → Ringing**:

- **Notifications** must be allowed, or Dun can't tell you anything.
- **Alarm volume** must be above zero to hear timers. Dun never raises it for you.
- **Alarms & reminders** must be allowed, or nothing can wake the phone at an
  exact time.
- **Unrestricted battery use**: on Samsung phones this is the single most common
  cause of a missed reminder overnight.
- Also worth doing on Samsung: **Settings → Battery → Background usage limits**,
  and make sure Dun is not in *Sleeping apps* or *Deep sleeping apps*.
- **Never force-stop Dun.** Android cancels an app's alarms when you force-stop
  it, and nothing will ring until you open Dun again.
- After a reboot, alarms are restored once you unlock the phone for the first
  time. Before that first unlock, Android keeps Dun's data encrypted and nothing
  can run.

## Updating the phone

New builds reach the phone through the PC, over the same connection your
reminders use. Put the APK in the PC's `updates` folder (see
[RELEASE.md](RELEASE.md)) and the phone offers it in **Settings →
Sync**. **Install** downloads the file and hands it to Android, which asks
before it installs anything.

## Countdowns

The **Countdowns** tab counts the time until a date, or since one: a trip, a
birthday, a deadline, how long since you quit something. Countdowns never ring;
they just keep count, and they sync to your other devices like everything else.

**Tap one to fill the screen**, upright or sideways, for a screenshot or just to
look at:

- Swipe, or use the four dots, to change its look: a flower, a poster, one shape
  for every day left, or a horizon. Each countdown remembers its own, on this
  device. Its icon and color carry through.
- The controls step aside after a few seconds and come back with a touch.
- **Share** on the phone sends it as a picture; **Copy** on the PC puts the picture
  on the clipboard.
- The pencil opens the countdown to change it. So does pressing and holding (or
  right-clicking) it in the list.

**Add countdown** makes a new one. The preview at the top shows each change as you
make it. **Style** has the icon (pick one or type any emoji), color, fill, size and
units.

- **Repeats** every week, month or year. A month that is too short uses its
  last day, and Feb 29 falls on Feb 28 in other years. For a birthday or an
  anniversary, enter the original date: Dun can then number it (**66th**), show
  the total time since that date, and show progress to the next one.
- By itself, a countdown counts down until the date and up once it has passed; a
  repeat counts down to the next one. You can also fix the direction.
- **Count the date itself as day 1**, for streaks.
- Choose which units to show, from years to seconds. A unit you leave out folds
  into the next one shown: "Days" alone can read "412 days". Without a set time,
  a date counts from midnight.
- **Pin** one to keep it first. Otherwise, upcoming dates come first, soonest
  first, then past dates, the most recent first.

## History, undo and backups

**Settings → History** lists what you've finished. Undo puts an item back as if it
had never been done; Restart runs a timer again from the top.

Swipe an item left and tap **Archive**, or swipe all the way across to archive
it in one go. On desktop you can drag a row with the mouse or swipe sideways
with two fingers on a touchpad, or open its actions (right-click, or press and hold).
Archiving stops its alerts and syncs to the other device. Use
**Undo** immediately, or **Settings → History → Archived → Restore** later. Restoring an
overdue item can make it ring again. Previously deleted items also appear here.

Timer and preset names are optional: a blank name becomes **5m timer**, for
example. Quick add accepts **in 15s** or **5m timer** without a separate title.
On desktop, **Ctrl+K** focuses quick add and **Ctrl+F** focuses search. Use arrow
keys to switch tabs or move through an item's actions, and Escape to dismiss.
In **New timer**, Up and Down (or the mouse wheel) change the focused hours,
minutes, or seconds; hold Shift to step by ten. On a phone, pull a sheet's top
edge down to put it away, and tap the current tab again to jump to the top.

**Settings → Backup** writes everything to a JSON file. Importing offers two
ways:

- **Merge** keeps whatever is newer on either side.
- **Replace** makes this device — and, once they sync, your other devices —
  match the file exactly.

## Android home-screen widget

Add **Dun countdown** from your launcher's widget picker. It starts at **3×1**;
resize it to **3×2** to reveal **Done** and **+5m Snooze**. These buttons become
available for due or snoozed items. Tap the name/countdown to open Dun, or the
settings icon to choose what this widget follows.

- **Next due** follows the earliest effective deadline across timers, reminders
  and upcoming countdowns.
  Snoozed items use the snooze end. Overdue items stay visible until handled;
  paused, ready, completed and archived items are excluded.
- **Pinned** follows one chosen item, including future runs of the same timer or
  occurrences of a repeating reminder. Paused timers show their remaining time;
  completed reminders show Done. An archived or missing item shows Item unavailable
  until you restore it or choose another.
- **Ignore repeating reminders** excludes recurring reminders from Next due for
  this widget. It does not exclude repeating countdowns or prevent you from
  explicitly pinning a repeating reminder. Each widget saves its own checkbox.
- **Countdowns** can be pinned, including dates in the past. They follow their
  until/since direction and weekly/monthly/yearly repeat, using the saved banner
  color and solid/soft/outline fill. They have no Done or Snooze actions. Past
  countdowns do not displace upcoming entries in Next due.

The widget uses a live hours:minutes:seconds readout, including for countdowns;
the banner's selected calendar units and other decorations are not copied.
Each widget keeps its own selection. Uncustomized colors follow Android's light/dark theme.
Countdowns tick in the launcher; schedule changes refresh through Dun's existing
alarm, sync and app updates. A due item shows time elapsed since its effective
deadline. Launcher grids determine exact sizing; the action row appears when
the widget has enough height.
Countdown date rollovers use a display-only update that does not ring or wake
the phone; Android may defer that update while asleep.

## Small print

- Repeating reminders can count **from the schedule** (every Monday at 9,
  whatever you do) or **after you finish** (eight hours after you took the last
  pill).
- Editing a repeat's rule never makes the old schedule ring retroactively.
- Reminders written as clock times follow the device's time zone. A reminder set
  for a clock time that a daylight-saving change removes shifts forward; one in
  a repeated hour uses the first.
- "Monthly on the 31st" falls on the last day of shorter months.
