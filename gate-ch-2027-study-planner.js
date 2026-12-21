"use strict";

var SECS = [
  ["Engineering Mathematics", 13, ["Linear algebra", "Calculus and vector calculus", "Differential equations, Laplace, PDEs", "Complex variables, probability, statistics", "AI/ML (regression, PCA) and numerical methods"]],
  ["Mass Transfer", 10, ["Diffusion, coefficients, theories, analogies", "Distillation and stage calculations", "Absorption, leaching, extraction, HTU/NTU", "Drying, humidification, adsorption, membranes"]],
  ["Chemical Reaction Engineering", 10, ["Kinetics and ideal reactors", "Multiple reactions, RTD, non-ideal, non-isothermal", "Enzymes, catalysis, diffusion effects, deactivation"]],
  ["Thermodynamics", 9, ["Laws, properties, equations of state", "Mixtures: fugacity, activity coefficients", "Phase equilibria (VLE)", "Chemical reaction equilibrium"]],
  ["Fluid Mechanics and Mechanical Operations", 9, ["Statics, kinematics, equations of motion", "Pipe flow, pumps, turbulence, boundary layer", "Packed and fluidized beds, immersed bodies", "Particle technology, settling, filtration, mixing"]],
  ["Heat Transfer", 8, ["Conduction", "Convection and radiation", "Boiling, condensation, evaporators", "Heat exchanger design"]],
  ["Instrumentation and Process Control", 8, ["Modeling, transfer functions, dynamics", "Controllers, stability, tuning, cascade, feed forward", "Sensors, control valves, P&ID"]],
  ["Chemical Technology", 7, ["Inorganic industries and fertilizers", "Petroleum refining and petrochemicals", "Polymers, pulp and paper, sugar and ethanol"]],
  ["Process Calculations", 6, ["Mass and energy balances", "Recycle, bypass, purge, degrees of freedom"]],
  ["Plant Design and Economics", 5, ["Cost estimation, depreciation, payback, DCF", "Optimization, equipment sizing, batch scheduling"]]
];

var TOTW = 85;
var KEY = "gate_ch_plan_v2";
var THEME_KEY = "gate_ch_plan_theme";
var S, TR, T, N, F, selectedDay = 0, calendarMonth = "";
var toastTimer;

function $(id) {
  return document.getElementById(id);
}

function pd(s) {
  return Date.parse(s + "T00:00:00Z");
}

function fd(ms) {
  return new Date(ms).toLocaleDateString("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
  });
}

function r2(x) {
  return Math.round(x * 100) / 100;
}

function dow(i) {
  return new Date(pd(S.start) + i * 864e5).getUTCDay();
}

function wk(i) {
  var d = dow(i);
  return d > 0 && d < 6;
}

function notify(message, kind) {
  var toast = $("toast");
  toast.textContent = message;
  toast.dataset.kind = kind || "success";
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(function () { toast.hidden = true; }, 3600);
}

function defaultState() {
  return { start: "2027-01-01", end: "2027-09-30", base: 2, day: 0, log: [] };
}

function load() {
  try {
    var raw = localStorage.getItem(KEY);
    if (!raw) {
      S = defaultState();
      return;
    }
    var saved = JSON.parse(raw);
    if (!saved || typeof saved.start !== "string" || typeof saved.end !== "string" ||
        !Number.isFinite(Number(saved.base)) || !Number.isInteger(Number(saved.day)) ||
        !Array.isArray(saved.log) || !Number.isFinite(pd(saved.start)) ||
        !Number.isFinite(pd(saved.end)) || pd(saved.end) < pd(saved.start)) {
      throw new Error("Invalid saved planner data");
    }
    S = {
      start: saved.start,
      end: saved.end,
      base: Math.min(8, Math.max(1, Number(saved.base))),
      day: Math.max(0, Number(saved.day)),
      log: saved.log
    };
  } catch (error) {
    S = defaultState();
    notify("Saved planner data could not be read. A fresh plan is ready.", "error");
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

function build() {
  N = Math.max(14, Math.round((pd(S.end) - pd(S.start)) / 864e5) + 1);
  F = Math.max(7, Math.round(N * 0.1));
  var studyDays = 0;
  for (var i = 0; i < N - F; i++) if (wk(i)) studyDays++;
  T = studyDays * S.base;
  TR = [[], []];
  var weights = [0, 0];
  SECS.forEach(function (section) {
    var track = weights[0] <= weights[1] ? 0 : 1;
    weights[track] += section[1];
    var hours = T * section[1] / TOTW;
    var perTopic = hours / section[2].length;
    section[2].forEach(function (name) {
      var start = TR[track].reduce(function (sum, topic) { return sum + topic.h; }, 0);
      TR[track].push({
        sec: section[0], name: name, h: perTopic, start: start,
        t: track, key: section[0] + name
      });
    });
  });
}

function tot(track) {
  return TR[track].reduce(function (sum, topic) { return sum + topic.h; }, 0);
}

function dn(track) {
  return S.log.reduce(function (sum, entry) { return sum + (track ? entry.b || 0 : entry.a || 0); }, 0);
}

function rem(track) {
  return Math.max(0, tot(track) - dn(track));
}

function remAll() {
  return rem(0) + rem(1);
}

function typ(i) {
  if (i >= N - F) return "m";
  if (!wk(i)) return "r";
  return remAll() > 0.001 ? "s" : "r";
}

function leftStudy() {
  var count = 0;
  for (var i = S.day; i < N - F; i++) if (wk(i)) count++;
  return count;
}

function goal() {
  if (typ(S.day) !== "s") return S.base;
  var left = leftStudy();
  var remaining = remAll();
  return left <= 0 ? remaining : Math.max(S.base, Math.ceil(remaining / left * 4) / 4);
}

function cur(track) {
  var done = dn(track);
  for (var k = 0; k < TR[track].length; k++) {
    var topic = TR[track][k];
    if (done < topic.start + topic.h - 1e-9) return topic;
  }
  return null;
}

function lastRev() {
  var revisedAt = {};
  S.log.forEach(function (entry, i) {
    (entry.r || []).forEach(function (key) { revisedAt[key] = i; });
  });
  return revisedAt;
}

function picks() {
  var revisedAt = lastRev();
  var candidates = [];
  TR.forEach(function (track, t) {
    track.forEach(function (topic) {
      if (dn(t) >= topic.start + topic.h - 1e-9) candidates.push(topic);
    });
  });
  if (!candidates.length) candidates = [cur(0), cur(1)].filter(Boolean);
  candidates.sort(function (a, b) {
    return (revisedAt[a.key] === undefined ? -1 : revisedAt[a.key]) -
      (revisedAt[b.key] === undefined ? -1 : revisedAt[b.key]);
  });
  return candidates.slice(0, 2);
}

function phaseName(type) {
  return { s: "Study day", r: "Revision day", m: "Mock-test phase", x: "Plan complete" }[type];
}

function saveEntry(hours) {
  if (S.day >= N) return;
  var type = typ(S.day);
  var entry = { h: hours, g: goal(), ty: type };
  if (type === "s") {
    var remaining = remAll();
    entry.a = hours * rem(0) / remaining;
    entry.b = hours * rem(1) / remaining;
  } else if (type === "r") {
    entry.r = hours > 0 ? picks().map(function (topic) { return topic.key; }) : [];
  }
  S.log[S.day] = entry;
  S.day++;
  selectedDay = S.day < N ? S.day : N - 1;
  var saved = save();
  render();
  return saved;
}

function stat(label, value, hint) {
  return '<div class="stat"><span class="stat-label">' + label + '</span>' +
    '<strong class="stat-value">' + value + '</strong><span class="stat-hint">' + hint + '</span></div>';
}

function renderToday() {
  var type = S.day < N ? typ(S.day) : "x";
  var dailyGoal = goal();
  var date = pd(S.start) + S.day * 864e5;
  var remaining = remAll();
  var expected = 0;
  for (var i = 0; i < S.day; i++) if (i < N - F && wk(i)) expected += S.base;
  var behind = Math.max(0, r2(expected - dn(0) - dn(1)));
  var today = $("today");
  var aboveBase = type === "s" && dailyGoal > S.base;
  today.className = "card today-card" + (aboveBase ? " behind" : "");

  if (type === "x") {
    today.innerHTML = '<div class="today-top"><div><p class="eyebrow">Plan complete</p>' +
      '<h2 class="today-title">That’s a wrap.</h2><p class="today-date">Your plan period has ended.</p></div>' +
      '<span class="phase-pill">Finished</span></div>' +
      '<div class="note' + (remaining > 0.001 ? ' warning' : '') + '">' +
      (remaining > 0.001 ? r2(remaining) + ' study hours remain unfinished. Adjust your dates or start a fresh plan in settings.' :
        'All planned study hours are complete. Nice work!') + '</div>';
    return;
  }

  var content = '<div class="today-top"><div><p class="eyebrow">Your next session</p>' +
    '<h2 class="today-title">' + phaseName(type) + '</h2><p class="today-date">' + fd(date) + '</p></div>' +
    '<span class="phase-pill">' + phaseName(type) + '</span></div>' +
    '<div class="goal-row"><strong class="goal-number">' + r2(dailyGoal) + '</strong>' +
    '<span class="goal-label">hours to log today</span></div>';

  if (type === "s") {
    var first = cur(0), second = cur(1), r0 = rem(0), r1 = rem(1);
    content += '<div class="focus-list"><div class="focus-item"><span class="focus-label">Subject 1 · ' +
      r2(dailyGoal * r0 / remaining) + ' h</span><strong>' +
      (first ? first.sec + ' — ' + first.name : 'Complete') + '</strong></div>' +
      '<div class="focus-item"><span class="focus-label">Subject 2 · ' + r2(dailyGoal * r1 / remaining) +
      ' h</span><strong>' + (second ? second.sec + ' — ' + second.name : 'Complete') + '</strong></div></div>' +
      '<div class="note' + (aboveBase ? ' warning' : '') + '">' +
      (aboveBase ? 'You are behind plan: ' + r2(remaining) + ' hours remain across ' + leftStudy() +
        ' weekdays, so today’s target has increased from ' + S.base + ' h.' +
        (dailyGoal > 6 ? ' Consider moving the end date or shortening the mock phase.' : '') :
        'You are on track. Log your study time when you finish to keep your schedule up to date.') + '</div>';
  } else if (type === "r") {
    var topics = picks();
    content += '<div class="focus-list">' + topics.map(function (topic, i) {
      return '<div class="focus-item"><span class="focus-label">Revision pick ' + (i + 1) +
        '</span><strong>' + topic.sec + ' — ' + topic.name + '</strong></div>';
    }).join("") + '</div><div class="note">Revise finished topics, starting with the ones you have not revisited recently.</div>';
  } else {
    content += '<div class="focus-list"><div class="focus-item"><span class="focus-label">Today’s focus</span>' +
      '<strong>Full-length mock test</strong></div><div class="focus-item"><span class="focus-label">After the test</span>' +
      '<strong>Review weak topics and mistakes</strong></div></div>' +
      '<div class="note">Final phase: no new topics. Alternate mock tests with previous-year papers.</div>';
  }
  content += '<div class="today-actions"><label class="hours-field">Hours studied today' +
    '<input type="number" id="hours-studied" min="0" max="16" step="0.25" value="' + r2(dailyGoal) + '"></label>' +
    '<button id="save-day">Save today’s entry</button><button class="button-danger" id="miss-day">Mark as missed</button></div>';
  today.innerHTML = content;

  $("save-day").addEventListener("click", function () {
    var input = $("hours-studied");
    var hours = Number(input.value);
    if (input.value.trim() === "" || !Number.isFinite(hours) || hours < 0 || hours > 16) {
      notify("Enter a number of study hours from 0 to 16.", "error");
      input.focus();
      return;
    }
    if (saveEntry(hours)) notify("Today’s entry saved.");
  });
  $("miss-day").addEventListener("click", function () {
    if (saveEntry(0)) notify("Day marked as missed. Unfinished study hours carry forward.");
  });
}

function monthList() {
  var start = new Date(pd(S.start));
  var end = new Date(pd(S.start) + (N - 1) * 864e5);
  var months = [];
  var cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  while (cursor <= end) {
    months.push({
      key: cursor.getUTCFullYear() + "-" + String(cursor.getUTCMonth() + 1).padStart(2, "0"),
      label: cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })
    });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return months;
}

function calendarStatus(index) {
  if (index < S.day && S.log[index]) {
    var entry = S.log[index];
    return entry.h <= 0 ? "missed" : entry.h >= entry.g - 1e-9 ? "complete" : "partial";
  }
  if (index === S.day && S.day < N) return "today";
  return typ(index) === "s" ? "upcoming" : "round";
}

function dayDescription(index) {
  var date = fd(pd(S.start) + index * 864e5);
  var status = calendarStatus(index);
  var entry = S.log[index];
  if (index < S.day && entry) {
    return {
      title: date + " · " + (status === "missed" ? "Missed" : status === "complete" ? "Goal met" : "Partly complete"),
      text: r2(entry.h) + " of " + r2(entry.g) + " h logged · " + phaseName(entry.ty)
    };
  }
  if (index === S.day && S.day < N) {
    return { title: date + " · Today", text: phaseName(typ(index)) + " · Goal: " + r2(goal()) + " h" };
  }
  return { title: date + " · Upcoming", text: phaseName(typ(index)) + (typ(index) === "s" ? " · Base goal: " + S.base + " h" : "") };
}

function renderCalendar() {
  var months = monthList();
  if (!months.length) return;
  var wantedKey = new Date(pd(S.start) + selectedDay * 864e5);
  wantedKey = wantedKey.getUTCFullYear() + "-" + String(wantedKey.getUTCMonth() + 1).padStart(2, "0");
  if (!months.some(function (month) { return month.key === calendarMonth; })) calendarMonth = wantedKey;

  var select = $("month-select");
  select.innerHTML = months.map(function (month) {
    return '<option value="' + month.key + '">' + month.label + '</option>';
  }).join("");
  select.value = calendarMonth;
  var month = months.filter(function (item) { return item.key === calendarMonth; })[0] || months[0];
  var parts = month.key.split("-");
  var year = Number(parts[0]), monthNumber = Number(parts[1]) - 1;
  var first = new Date(Date.UTC(year, monthNumber, 1));
  var daysInMonth = new Date(Date.UTC(year, monthNumber + 1, 0)).getUTCDate();
  var offset = (first.getUTCDay() + 6) % 7;
  var grid = "";

  for (var empty = 0; empty < offset; empty++) grid += '<span class="day empty" aria-hidden="true"></span>';
  for (var day = 1; day <= daysInMonth; day++) {
    var index = Math.round((Date.UTC(year, monthNumber, day) - pd(S.start)) / 864e5);
    if (index < 0 || index >= N) {
      grid += '<span class="day empty" aria-hidden="true"></span>';
      continue;
    }
    var status = calendarStatus(index);
    var round = status === "round" || (status === "upcoming" && typ(index) !== "s");
    var classes = "day" + (status === "complete" ? " is-complete" : "") +
      (status === "partial" ? " is-partial" : "") + (status === "missed" ? " is-missed" : "") +
      (status === "today" ? " is-today" : "") + (round ? " is-round" : "") +
      (index === selectedDay ? " is-selected" : "");
    var label = fd(pd(S.start) + index * 864e5) + " — " + status;
    grid += '<button type="button" class="' + classes + '" data-day="' + index +
      '" aria-label="' + label + '" aria-pressed="' + (index === selectedDay) +
      '" title="' + label + '">' + day + '</button>';
  }
  $("calendar-grid").innerHTML = grid;
  $("month-prev").disabled = months[0].key === month.key;
  $("month-next").disabled = months[months.length - 1].key === month.key;

  $("calendar-grid").querySelectorAll("[data-day]").forEach(function (button) {
    button.addEventListener("click", function () {
      selectedDay = Number(button.dataset.day);
      var date = new Date(pd(S.start) + selectedDay * 864e5);
      calendarMonth = date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0");
      renderCalendar();
    });
  });
  var detail = dayDescription(selectedDay);
  $("day-detail").innerHTML = '<strong>' + detail.title + '</strong><p>' + detail.text + '</p>';
}

function renderSyllabus() {
  var revised = {};
  S.log.forEach(function (entry) {
    (entry.r || []).forEach(function (key) { revised[key] = (revised[key] || 0) + 1; });
  });
  var current = [cur(0), cur(1)];
  var completed = dn(0) + dn(1);
  var html = '<div class="syllabus-progress"><span>Overall study progress</span><strong>' +
    Math.round(Math.min(1, completed / T) * 100) + '%</strong><div class="progress-track"><span style="width:' +
    Math.round(Math.min(1, completed / T) * 100) + '%"></span></div></div>';

  SECS.forEach(function (section) {
    var items = [], trackIndex = 0;
    TR.forEach(function (track, t) {
      track.forEach(function (topic) {
        if (topic.sec === section[0]) { items.push(topic); trackIndex = t; }
      });
    });
    var total = 0, done = 0;
    items.forEach(function (topic) {
      total += topic.h;
      done += Math.min(topic.h, Math.max(0, dn(trackIndex) - topic.start));
    });
    html += '<div class="subject"><div class="subject-heading"><strong class="subject-title">' +
      section[0] + '</strong><span class="subject-meta">' + section[1] + '/' + TOTW +
      ' marks · Subject slot ' + (trackIndex + 1) + ' · ' + r2(done) + ' / ' + r2(total) + ' h</span></div><div class="topic-list">';
    items.forEach(function (topic) {
      var percent = Math.min(1, Math.max(0, (dn(trackIndex) - topic.start) / topic.h));
      var isCurrent = current[trackIndex] === topic;
      var revisionCount = revised[topic.key] || 0;
      html += '<div class="topic-row' + (isCurrent ? ' is-current' : '') + '"><span>' +
        topic.name + (isCurrent ? ' · Up next' : '') + (revisionCount ? ' · Revised ' + revisionCount + '×' : '') +
        '</span><span class="topic-hours">' + r2(topic.h) + ' h</span><div class="topic-track"><span style="width:' +
        Math.round(percent * 100) + '%"></span></div></div>';
    });
    html += '</div></div>';
  });
  $("syllabus").innerHTML = html;
}

function render() {
  var type = S.day < N ? typ(S.day) : "x";
  var expected = 0;
  for (var i = 0; i < S.day; i++) if (i < N - F && wk(i)) expected += S.base;
  var completed = dn(0) + dn(1);
  var percentage = T ? Math.round(Math.min(1, completed / T) * 100) : 0;
  $("stats").innerHTML =
    stat("Plan day", Math.min(S.day + 1, N) + " / " + N, phaseName(type)) +
    stat("Today", S.day < N ? fd(pd(S.start) + S.day * 864e5) : "Complete", "Current plan date") +
    stat("Study remaining", r2(remAll()) + " h", "Across both subject tracks") +
    stat("Weekdays left", leftStudy(), "Before the mock-test phase") +
    stat("Progress", percentage + "%", r2(Math.max(0, expected - completed)) + " h behind base plan");
  renderToday();
  renderCalendar();
  renderSyllabus();
}

function applyPlan() {
  var start = $("start-date").value;
  var end = $("end-date").value;
  var base = Number($("base-hours").value);
  if (!start || !end || !Number.isFinite(pd(start)) || !Number.isFinite(pd(end)) ||
      pd(end) < pd(start) + 30 * 864e5) {
    notify("Choose valid dates at least 30 days apart.", "error");
    return;
  }
  if (!Number.isFinite(base) || base < 1 || base > 8 || Math.round(base * 2) !== base * 2) {
    notify("Set the weekday target from 1 to 8 hours, in half-hour steps.", "error");
    return;
  }
  S = { start: start, end: end, base: base, day: 0, log: [] };
  selectedDay = 0;
  calendarMonth = "";
  build();
  var saved = save();
  render();
  if (saved) notify("Plan updated and progress restarted.");
}

function runSimulation() {
  var days = Number($("simulation-days").value);
  var missChance = Number($("miss-chance").value);
  if ($("simulation-days").value.trim() === "" || $("miss-chance").value.trim() === "" ||
      !Number.isInteger(days) || days < 1 || days > 270 ||
      !Number.isFinite(missChance) || missChance < 0 || missChance > 100) {
    notify("Choose 1–270 simulation days and a miss chance from 0–100%.", "error");
    return;
  }
  var run = 0;
  for (; run < days && S.day < N; run++) {
    var dailyGoal = goal(), random = Math.random();
    saveEntryForSimulation(random < missChance / 100 ? 0 : random < missChance / 100 + 0.1 ? r2(dailyGoal / 2) : dailyGoal);
  }
  var saved = save();
  render();
  if (saved) {
    notify(run ? "Simulated " + run + (run === 1 ? " day." : " days.") : "The plan has already ended.", run ? "success" : "error");
  }
}

function saveEntryForSimulation(hours) {
  var type = typ(S.day);
  var entry = { h: hours, g: goal(), ty: type };
  if (type === "s") {
    var remaining = remAll();
    entry.a = hours * rem(0) / remaining;
    entry.b = hours * rem(1) / remaining;
  } else if (type === "r") {
    entry.r = hours > 0 ? picks().map(function (topic) { return topic.key; }) : [];
  }
  S.log[S.day] = entry;
  S.day++;
}

function exportProgress() {
  try {
    var blob = new Blob([JSON.stringify({ ...S, exportedAt: new Date().toISOString() }, null, 2)], {
      type: "application/json"
    });
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "gate-ch-2027-study-progress.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    notify("Progress backup downloaded.");
  } catch (error) {
    notify("Could not export progress. Please try again.", "error");
  }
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

function activeTheme() {
  if (document.documentElement.dataset.theme) return document.documentElement.dataset.theme;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function init() {
  load();
  build();
  selectedDay = Math.min(S.day, N - 1);
  $("start-date").value = S.start;
  $("end-date").value = S.end;
  $("base-hours").value = S.base;
  $("theme-toggle").addEventListener("click", function () {
    setTheme(activeTheme() === "dark" ? "light" : "dark");
  });
  $("apply-plan").addEventListener("click", applyPlan);
  $("reset-progress").addEventListener("click", function () {
    if (!window.confirm("Clear all logged progress and start this plan again?")) return;
    S.day = 0;
    S.log = [];
    selectedDay = 0;
    var saved = save();
    render();
    if (saved) notify("Progress cleared.");
  });
  $("simulate").addEventListener("click", runSimulation);
  $("export-progress").addEventListener("click", exportProgress);
  $("month-select").addEventListener("change", function () {
    calendarMonth = this.value;
    renderCalendar();
  });
  $("month-prev").addEventListener("click", function () {
    var months = monthList(), index = months.findIndex(function (month) { return month.key === calendarMonth; });
    if (index > 0) { calendarMonth = months[index - 1].key; renderCalendar(); }
  });
  $("month-next").addEventListener("click", function () {
    var months = monthList(), index = months.findIndex(function (month) { return month.key === calendarMonth; });
    if (index >= 0 && index < months.length - 1) { calendarMonth = months[index + 1].key; renderCalendar(); }
  });
  try {
    var savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "light" || savedTheme === "dark") document.documentElement.dataset.theme = savedTheme;
  } catch (error) {
    notify("Theme preference could not be loaded; using your system setting.", "error");
  }
  var currentTheme = activeTheme();
  $("theme-toggle").textContent = currentTheme === "dark" ? "☀ Light" : "☾ Theme";
  $("theme-toggle").setAttribute("aria-label", currentTheme === "dark" ? "Switch to light theme" : "Switch theme");
  render();
}

document.addEventListener("DOMContentLoaded", init);
