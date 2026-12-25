"use strict";

var SUBJECTS = [
  { id: "engineering-mathematics", name: "Engineering Mathematics", start: "2026-09-05", end: "2026-12-10" },
  { id: "foundation-math", name: "Foundation of Engineering Math", start: "2026-09-14", end: "2026-10-09" },
  { id: "process-calculation", name: "Process Calculation", start: "2026-10-12", end: "2026-11-05" },
  { id: "reaction-engineering", name: "Chemical Reaction Engineering", start: "2026-11-12", end: "2026-12-30" },
  { id: "chemical-technology", name: "Chemical Technology", start: "2026-12-31", end: "2027-02-05" },
  { id: "mechanical-operations", name: "Mechanical Operations", start: "2027-02-08", end: "2027-03-05" },
  { id: "fluid-mechanics", name: "Fluid Mechanics", start: "2027-03-08", end: "2027-04-09" },
  { id: "plant-design", name: "Plant Design and Economics", start: "2027-04-12", end: "2027-05-07" },
  { id: "general-thermodynamics", name: "General Thermodynamics", start: "2027-05-10", end: "2027-05-28" },
  { id: "heat-transfer", name: "Heat Transfer", start: "2027-05-31", end: "2027-07-02" },
  { id: "process-control", name: "Process Dynamics and Control", start: "2027-07-05", end: "2027-07-30" },
  { id: "solution-thermodynamics", name: "Solution Thermodynamics", start: "2027-08-02", end: "2027-09-03" },
  { id: "mass-transfer", name: "Mass Transfer Operation", start: "2027-09-06", end: "2027-10-08" }
];

var FLEX_SUBJECTS = [
  { id: "physics", name: "Physics", status: "Bulk recorded" },
  { id: "verbal-aptitude", name: "Verbal Aptitude", status: "Bulk recorded" },
  { id: "general-aptitude", name: "General Aptitude", status: "Dates to be announced" }
];
var KEY = "gate_ch_2028_lecture_planner_v1";
var THEME_KEY = "gate_ch_plan_theme";
var START = SUBJECTS[0].start;
var END = SUBJECTS[SUBJECTS.length - 1].end;
var S, selectedDate, calendarMonth = "", toastTimer;

function $(id) {
  return document.getElementById(id);
}

function pd(date) {
  return Date.parse(date + "T00:00:00Z");
}

function dateKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

function todayKey() {
  var now = new Date();
  return dateKey(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function fd(date) {
  return new Date(pd(date)).toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
  });
}

function monthKey(date) {
  return date.slice(0, 7);
}

function notify(message, kind) {
  var toast = $("toast");
  toast.textContent = message;
  toast.dataset.kind = kind || "success";
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(function () { toast.hidden = true; }, 3500);
}

function defaultState() {
  return { completedBacklog: [], log: {} };
}

function load() {
  try {
    var raw = localStorage.getItem(KEY);
    if (!raw) {
      S = defaultState();
      return;
    }
    var saved = JSON.parse(raw);
    if (!saved || !Array.isArray(saved.completedBacklog) || !saved.log ||
        typeof saved.log !== "object" || Array.isArray(saved.log)) {
      throw new Error("Invalid lecture planner data");
    }
    S = {
      completedBacklog: saved.completedBacklog.filter(function (id) {
        return SUBJECTS.some(function (subject) { return subject.id === id; });
      }),
      log: saved.log
    };
    Object.keys(S.log).forEach(function (date) {
      var entry = S.log[date];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !entry ||
          !Array.isArray(entry.slots) || entry.slots.length !== 2) {
        delete S.log[date];
        return;
      }
      entry.slots = entry.slots.map(function (slot) {
        return {
          subjectId: typeof slot.subjectId === "string" ? slot.subjectId : "buffer",
          done: slot.done === true
        };
      });
    });
  } catch (error) {
    S = defaultState();
    notify("Saved lecture progress could not be read. A fresh planner is ready.", "error");
  }
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S));
    return true;
  } catch (error) {
    notify("Progress could not be saved in this browser. Your current session is still available.", "error");
    return false;
  }
}

function backlogSubjects() {
  var today = todayKey();
  return SUBJECTS.filter(function (subject) {
    return subject.end < today;
  });
}

function pendingBacklog() {
  return backlogSubjects().filter(function (subject) {
    return S.completedBacklog.indexOf(subject.id) === -1;
  });
}

function scheduledSubjects(date) {
  return SUBJECTS.filter(function (subject) {
    return date >= subject.start && date <= subject.end;
  });
}

function subjectById(id) {
  return SUBJECTS.filter(function (subject) { return subject.id === id; })[0] || null;
}

function planSlots(date) {
  var backlog = pendingBacklog();
  var scheduled = scheduledSubjects(date);
  if (backlog.length) {
    return [
      { subjectId: backlog[0].id, label: "Backlog · first priority" },
      scheduled.length
        ? { subjectId: scheduled[scheduled.length - 1].id, label: "Dated lecture" }
        : { subjectId: "buffer", label: "Catch-up / lecture review" }
    ];
  }
  if (scheduled.length > 1) {
    return [
      { subjectId: scheduled[0].id, label: "Dated lecture" },
      { subjectId: scheduled[scheduled.length - 1].id, label: "Dated lecture" }
    ];
  }
  if (scheduled.length === 1) {
    return [
      { subjectId: scheduled[0].id, label: "Lecture 1" },
      { subjectId: scheduled[0].id, label: "Lecture 2" }
    ];
  }
  return [
    { subjectId: "buffer", label: "Catch-up / lecture review" },
    { subjectId: "buffer", label: "Catch-up / lecture review" }
  ];
}

function daySlots(date) {
  var entry = S.log[date];
  if (entry) {
    var planned = planSlots(date);
    return entry.slots.map(function (slot, index) {
      return {
        subjectId: slot.subjectId,
        done: slot.done,
        label: slot.label || planned[index].label
      };
    });
  }
  return planSlots(date).map(function (slot) {
    return { subjectId: slot.subjectId, done: false, label: slot.label };
  });
}

function subjectName(id) {
  if (id === "buffer") return "Catch-up / lecture review";
  return (subjectById(id) || {}).name || "Scheduled lecture";
}

function countDone(date) {
  return daySlots(date).filter(function (slot) { return slot.done; }).length;
}

function stat(label, value, hint) {
  return '<div class="stat"><span class="stat-label">' + label + '</span>' +
    '<strong class="stat-value">' + value + '</strong><span class="stat-hint">' + hint + '</span></div>';
}

function renderStats() {
  var today = todayKey();
  var scheduled = scheduledSubjects(today);
  var done = countDone(today);
  $("stats").innerHTML =
    stat("Today", fd(today), scheduled.length ? scheduled.map(function (s) { return s.name; }).join(" · ") : "Catch-up day") +
    stat("Today's lectures", done + " / 2", done === 2 ? "Both slots complete" : (2 - done) + " remaining") +
    stat("Backlog", pendingBacklog().length, "Past subjects to catch up") +
    stat("Next dated subject", scheduledSubjects(today)[0] ? scheduledSubjects(today)[0].name :
      (SUBJECTS.filter(function (s) { return s.start > today; })[0] || {}).name || "Plan complete",
    scheduled.length ? "Current in the PDF schedule" : "From the PDF schedule");
}

function toggleLecture(index, checked) {
  var slots = daySlots(selectedDate);
  slots[index].done = checked;
  S.log[selectedDate] = { slots: slots.map(function (slot) {
    return { subjectId: slot.subjectId, done: slot.done, label: slot.label };
  }) };
  if (!save()) return;
  render();
}

function renderToday() {
  var today = todayKey();
  var selectedIsToday = selectedDate === today;
  var scheduled = scheduledSubjects(selectedDate);
  var backlog = pendingBacklog();
  var slots = daySlots(selectedDate);
  var title = selectedIsToday ? "Today’s lectures" : selectedDate < today ? "Lecture log" : "Upcoming lectures";
  var count = slots.filter(function (slot) { return slot.done; }).length;
  var html = '<div class="today-top"><div><p class="eyebrow">' +
    (selectedIsToday ? "Two lecture slots" : "Selected day") + '</p><h2 class="today-title">' +
    title + '</h2><p class="today-date">' + fd(selectedDate) + '</p></div><span class="phase-pill">' +
    count + ' / 2 complete</span></div><div class="lecture-list">';

  slots.forEach(function (slot, index) {
    var label = slot.label || (slot.subjectId === "buffer" ? "Catch-up / lecture review" : "Lecture slot");
    html += '<label class="lecture-slot' + (slot.done ? " is-done" : "") + '">' +
      '<input type="checkbox" data-slot="' + index + '"' + (slot.done ? " checked" : "") + '>' +
      '<span class="lecture-slot-copy"><span class="focus-label">' + label + ' · Lecture ' + (index + 1) +
      '</span><strong>' + subjectName(slot.subjectId) + '</strong></span></label>';
  });
  html += '</div><div class="note">' +
    (backlog.length
      ? backlog.length + ' past subject' + (backlog.length === 1 ? " is" : "s are") +
        ' still in your backlog. Slot 1 prioritizes “' + backlog[0].name + '”; mark subjects caught up in the backlog list below.'
      : scheduled.length
        ? 'No past dated subjects remain. Use both slots for the subject(s) scheduled on this date.'
        : 'No dated subject is scheduled for this date. Use these slots for catch-up or recorded lectures.') +
    '</div>';
  $("today").innerHTML = html;
  $("today").querySelectorAll("[data-slot]").forEach(function (input) {
    input.addEventListener("change", function () {
      toggleLecture(Number(input.dataset.slot), input.checked);
    });
  });
}

function renderBacklog() {
  var all = backlogSubjects();
  if (!all.length) {
    $("backlog").innerHTML = '<p class="empty-state">No dated subjects are past their end date. Your backlog will appear here as dates pass.</p>';
    return;
  }
  var html = '<div class="backlog-summary">' + pendingBacklog().length + ' of ' + all.length +
    ' past subjects remaining</div>';
  all.forEach(function (subject) {
    var complete = S.completedBacklog.indexOf(subject.id) !== -1;
    html += '<div class="backlog-row' + (complete ? " is-done" : "") + '"><div><strong>' +
      subject.name + '</strong><span>' + fd(subject.start) + ' – ' + fd(subject.end) +
      (complete ? " · Caught up" : " · Backlog") + '</span></div><button type="button" class="' +
      (complete ? "button-secondary" : "") + '" data-backlog="' + subject.id + '">' +
      (complete ? "Reopen" : "Mark caught up") + '</button></div>';
  });
  $("backlog").innerHTML = html;
  $("backlog").querySelectorAll("[data-backlog]").forEach(function (button) {
    button.addEventListener("click", function () {
      var id = button.dataset.backlog;
      if (S.completedBacklog.indexOf(id) === -1) S.completedBacklog.push(id);
      else S.completedBacklog = S.completedBacklog.filter(function (item) { return item !== id; });
      if (save()) {
        render();
        notify(subjectName(id) + (S.completedBacklog.indexOf(id) !== -1 ? " marked caught up." : " returned to backlog."));
      }
    });
  });
}

function monthList() {
  var months = [];
  var cursor = new Date(Date.UTC(Number(START.slice(0, 4)), Number(START.slice(5, 7)) - 1, 1));
  var end = new Date(Date.UTC(Number(END.slice(0, 4)), Number(END.slice(5, 7)) - 1, 1));
  while (cursor <= end) {
    var key = cursor.getUTCFullYear() + "-" + String(cursor.getUTCMonth() + 1).padStart(2, "0");
    months.push({
      key: key,
      label: cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
    });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return months;
}

function calendarStatus(date) {
  var done = countDone(date);
  if (done === 2) return "complete";
  if (done === 1) return "partial";
  if (date === todayKey()) return "today";
  if (date < todayKey()) return "unlogged";
  return "upcoming";
}

function renderCalendar() {
  var months = monthList();
  if (!months.some(function (month) { return month.key === calendarMonth; })) calendarMonth = monthKey(selectedDate);
  var select = $("month-select");
  select.innerHTML = months.map(function (month) {
    return '<option value="' + month.key + '">' + month.label + '</option>';
  }).join("");
  select.value = calendarMonth;

  var parts = calendarMonth.split("-");
  var year = Number(parts[0]), month = Number(parts[1]) - 1;
  var first = new Date(Date.UTC(year, month, 1));
  var daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  var offset = (first.getUTCDay() + 6) % 7;
  var html = "";
  for (var empty = 0; empty < offset; empty++) html += '<span class="day empty" aria-hidden="true"></span>';
  for (var day = 1; day <= daysInMonth; day++) {
    var date = dateKey(Date.UTC(year, month, day));
    if (date < START || date > END) {
      html += '<span class="day empty" aria-hidden="true"></span>';
      continue;
    }
    var status = calendarStatus(date);
    var classes = "day" + (status === "complete" ? " is-complete" : "") +
      (status === "partial" ? " is-partial" : "") + (status === "missed" ? " is-missed" : "") +
      (date === todayKey() ? " is-today" : "") + (date === selectedDate ? " is-selected" : "");
    var label = fd(date) + " — " + status + " — " + countDone(date) + " of 2 lectures complete";
    html += '<button type="button" class="' + classes + '" data-date="' + date +
      '" aria-label="' + label + '" aria-pressed="' + (date === selectedDate) +
      '" title="' + label + '">' + day + '</button>';
  }
  $("calendar-grid").innerHTML = html;
  $("month-prev").disabled = months[0].key === calendarMonth;
  $("month-next").disabled = months[months.length - 1].key === calendarMonth;
  $("calendar-grid").querySelectorAll("[data-date]").forEach(function (button) {
    button.addEventListener("click", function () {
      selectedDate = button.dataset.date;
      render();
    });
  });
  var active = scheduledSubjects(selectedDate).map(function (subject) { return subject.name; });
  var done = countDone(selectedDate);
  $("day-detail").innerHTML = '<strong>' + fd(selectedDate) + ' · ' + done +
    ' of 2 lectures complete</strong><p>' + (active.length ? "PDF schedule: " + active.join(" · ") :
      "No dated subject in the PDF schedule; use as a catch-up or recorded-lecture day.") + '</p>';
}

function scheduleStatus(subject) {
  var today = todayKey();
  if (subject.end < today) {
    return S.completedBacklog.indexOf(subject.id) !== -1 ? "Backlog complete" : "Backlog";
  }
  if (subject.start > today) return "Upcoming";
  return "In progress";
}

function renderSchedule() {
  var html = '<div class="schedule-list">';
  SUBJECTS.forEach(function (subject) {
    html += '<div class="schedule-row"><strong>' + subject.name + '</strong><span>' +
      fd(subject.start) + ' – ' + fd(subject.end) + '</span><b class="schedule-state state-' +
      scheduleStatus(subject).toLowerCase().replace(/\s+/g, "-") + '">' + scheduleStatus(subject) + '</b></div>';
  });
  FLEX_SUBJECTS.forEach(function (subject) {
    html += '<div class="schedule-row"><strong>' + subject.name + '</strong><span>' +
      subject.status + '</span><b class="schedule-state state-flex">' + subject.status + '</b></div>';
  });
  html += '</div>';
  $("syllabus").innerHTML = html;
}

function render() {
  renderStats();
  renderToday();
  renderBacklog();
  renderCalendar();
  renderSchedule();
}

function exportProgress() {
  try {
    var blob = new Blob([JSON.stringify({
      plan: SUBJECTS,
      flexibleSubjects: FLEX_SUBJECTS,
      completedBacklog: S.completedBacklog,
      lectureLog: S.log,
      exportedAt: new Date().toISOString()
    }, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "gate-2028-lecture-progress.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    notify("Progress backup downloaded.");
  } catch (error) {
    notify("Could not export progress. Please try again.", "error");
  }
}

function activeTheme() {
  if (document.documentElement.dataset.theme) return document.documentElement.dataset.theme;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $("theme-toggle").textContent = theme === "dark" ? "☀ Light" : "☾ Theme";
  $("theme-toggle").setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch theme");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (error) {
    notify("Theme changed, but this browser could not save the preference.", "error");
  }
}

function init() {
  load();
  var today = todayKey();
  selectedDate = today < START ? START : today > END ? END : today;
  calendarMonth = monthKey(selectedDate);
  $("theme-toggle").addEventListener("click", function () {
    setTheme(activeTheme() === "dark" ? "light" : "dark");
  });
  $("reset-progress").addEventListener("click", function () {
    if (!window.confirm("Clear all lecture and backlog progress?")) return;
    S = defaultState();
    var today = todayKey();
    selectedDate = today < START ? START : today > END ? END : today;
    calendarMonth = monthKey(selectedDate);
    if (save()) {
      render();
      notify("Lecture and backlog progress cleared.");
    }
  });
  $("export-progress").addEventListener("click", exportProgress);
  $("month-select").addEventListener("change", function () {
    calendarMonth = this.value;
    renderCalendar();
  });
  $("month-prev").addEventListener("click", function () {
    var months = monthList();
    var index = months.findIndex(function (month) { return month.key === calendarMonth; });
    if (index > 0) {
      calendarMonth = months[index - 1].key;
      renderCalendar();
    }
  });
  $("month-next").addEventListener("click", function () {
    var months = monthList();
    var index = months.findIndex(function (month) { return month.key === calendarMonth; });
    if (index >= 0 && index < months.length - 1) {
      calendarMonth = months[index + 1].key;
      renderCalendar();
    }
  });
  try {
    var theme = localStorage.getItem(THEME_KEY);
    if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
  } catch (error) {
    notify("Theme preference could not be loaded; using your system setting.", "error");
  }
  var currentTheme = activeTheme();
  $("theme-toggle").textContent = currentTheme === "dark" ? "☀ Light" : "☾ Theme";
  $("theme-toggle").setAttribute("aria-label", currentTheme === "dark" ? "Switch to light theme" : "Switch theme");
  render();
}

document.addEventListener("DOMContentLoaded", init);
