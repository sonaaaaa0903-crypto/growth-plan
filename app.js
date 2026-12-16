"use strict";
/* 毛毛成长计划 v1 — 私人 PWA
   数据保存在本机浏览器 localStorage；可在「统计」页导出/导入 JSON 备份。 */

const STORE_KEY = "growthPWA.v1";
const CATEGORIES = [
  { name: "学习",   bg: "#fbeecb", ink: "#7a5c1e", dot: "#e5b83e" },
  { name: "考试",   bg: "#fbdce8", ink: "#a03d63", dot: "#e97ba4" },
  { name: "阅读",   bg: "#d9ecfb", ink: "#2c5f7c", dot: "#5aa7d6" },
  { name: "运动",   bg: "#dcf2d2", ink: "#4a7a2e", dot: "#7cbf4e" },
  { name: "生活",   bg: "#e6dcfb", ink: "#5b4a86", dot: "#9a7fe0" },
  { name: "其他",   bg: "#f3e7d3", ink: "#8a6d5c", dot: "#c9a583" }
];
const MODES = {
  normal: { label: "😊 正常模式", say: "今天也一起加油吧！" },
  sprint: { label: "🔥 冲刺模式", say: "冲刺阶段，全力以赴！" },
  rest:   { label: "🌿 休息模式", say: "慢慢来，休息也是计划的一部分。" }
};

/* ---------- 日期工具 ---------- */
const pad = (n) => String(n).padStart(2, "0");
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => dateKey(new Date());
function addDays(key, n) {
  const d = new Date(key + "T00:00:00"); d.setDate(d.getDate() + n); return dateKey(d);
}
function daysBetween(fromKey, toKey) {
  return Math.round((new Date(toKey + "T00:00:00") - new Date(fromKey + "T00:00:00")) / 864e5);
}
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
function fmtDateCN(key) {
  const d = new Date(key + "T00:00:00");
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} 星期${WEEK[d.getDay()]}`;
}
function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
function fmtClock(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const catOf = (name) => CATEGORIES.find((c) => c.name === name) || CATEGORIES[CATEGORIES.length - 1];

/* ---------- 状态 ---------- */
function seedState() {
  const t = todayKey(), tm = addDays(t, 1);
  const mk = (date, start, end, title, category) =>
    ({ id: uid() + start, date, start, end, title, category, done: false, actualSec: 0 });
  return {
    version: 1,
    mode: "normal",
    mainCountdown: { title: "我的目标倒计时", date: addDays(t, 36), target: "写下你的目标（点这里编辑）" },
    secondary: { title: "下一件重要事项", date: addDays(t, 8) },
    tasks: [
      mk(t, "09:30", "10:45", "示例任务：复习第一章（点我可编辑/删除）", "学习"),
      mk(t, "11:00", "12:00", "示例任务：阅读练习，限时做题", "考试"),
      mk(t, "15:30", "16:00", "示例任务：背单词 30 个", "阅读"),
      mk(tm, "09:30", "10:45", "示例任务：明天的第一项计划", "学习")
    ],
    sessions: [],
    timer: null, // {taskId|null, startedAt, accumulatedSec, running, targetSec|null}
    pet: { name: "毛毛", xp: 0, fedOn: "", playedOn: "" }
  };
}
let state;
try {
  state = JSON.parse(localStorage.getItem(STORE_KEY)) || seedState();
} catch { state = seedState(); }
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
save();

const tasksOn = (key) => state.tasks.filter((t) => t.date === key)
  .sort((a, b) => (a.start || "99:99").localeCompare(b.start || "99:99"));
const plannedSec = (list) => list.reduce((sum, t) => {
  if (!t.start || !t.end) return sum;
  const [sh, sm] = t.start.split(":").map(Number), [eh, em] = t.end.split(":").map(Number);
  return sum + Math.max(0, (eh * 60 + em - sh * 60 - sm) * 60);
}, 0);
const actualSecOn = (key) => state.sessions.filter((s) => s.date === key)
  .reduce((sum, s) => sum + s.seconds, 0);

/* ---------- 吉祥物 SVG ---------- */
function mascotSVG(size = 128) {
  return `<svg viewBox="0 0 200 200" width="${size}" height="${size}" aria-hidden="true">
    <path d="M100 34 V18" stroke="#26545e" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="82" cy="14" rx="17" ry="10" fill="#78c778" stroke="#26545e" stroke-width="4"/>
    <ellipse cx="118" cy="14" rx="17" ry="10" fill="#78c778" stroke="#26545e" stroke-width="4"/>
    <ellipse cx="66" cy="176" rx="20" ry="10" fill="#a8d640" stroke="#26545e" stroke-width="4"/>
    <ellipse cx="134" cy="176" rx="20" ry="10" fill="#a8d640" stroke="#26545e" stroke-width="4"/>
    <rect x="22" y="34" width="156" height="140" rx="68" fill="#a8d640" stroke="#26545e" stroke-width="5"/>
    <ellipse cx="74" cy="94" rx="8" ry="11" fill="#26545e"/>
    <ellipse cx="126" cy="94" rx="8" ry="11" fill="#26545e"/>
    <rect x="80" y="108" width="40" height="34" rx="12" fill="#26545e"/>
    <rect x="87" y="126" width="26" height="16" rx="7" fill="#f48fb1"/>
    <ellipse cx="50" cy="120" rx="12" ry="8" fill="#facc5c"/>
    <ellipse cx="150" cy="120" rx="12" ry="8" fill="#facc5c"/>
  </svg>`;
}

/* ---------- 导航 ---------- */
const TABS = [
  { id: "today", label: "今日", ico: "🏠" },
  { id: "calendar", label: "日历", ico: "📅" },
  { id: "study", label: "学习", ico: "📖" },
  { id: "pet", label: "宠物", ico: "💗" },
  { id: "stats", label: "统计", ico: "📊" }
];
let currentTab = "today";
function renderTabs() {
  document.getElementById("tabbar").innerHTML = TABS.map((t) =>
    `<button class="tab ${t.id === currentTab ? "on" : ""}" data-tab="${t.id}">
       <span class="ico">${t.ico}</span>${t.label}</button>`).join("");
  document.querySelectorAll(".tab").forEach((el) =>
    el.addEventListener("click", () => switchTab(el.dataset.tab)));
}
function switchTab(id) {
  currentTab = id;
  document.querySelectorAll(".page").forEach((p) =>
    p.classList.toggle("active", p.id === "page-" + id));
  renderTabs(); renderPage(id);
  window.scrollTo({ top: 0 });
}
function renderPage(id) {
  ({ today: renderToday, calendar: renderCalendar, study: renderStudy,
     pet: renderPet, stats: renderStats })[id]();
}
function renderAll() { renderTabs(); renderPage(currentTab); }

let toastTimer;
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
}

/* ---------- 今日页 ---------- */
let todayViewOffset = 0; // 0=今日 1=明日
function taskRowHTML(t) {
  const c = catOf(t.category);
  const running = state.timer && state.timer.taskId === t.id && state.timer.running;
  return `<div class="task ${t.done ? "done" : ""}" data-id="${t.id}">
    <button class="check" data-act="toggle" aria-label="完成">${t.done ? "✓" : ""}</button>
    <div class="times"><div class="t1">${esc(t.start || "--:--")}</div>
      <div class="t2">${esc(t.end || "")}</div></div>
    <div class="body" data-act="edit">
      <div class="title">${esc(t.title)}</div>
      ${t.actualSec > 0 ? `<div class="actual">⏱ 已学 ${fmtDur(t.actualSec)}</div>` : ""}
    </div>
    <span class="tag" style="background:${c.bg};color:${c.ink}">${esc(t.category)}</span>
    <button class="play-btn ${running ? "running" : ""}" data-act="play" aria-label="计时">
      ${running ? "⏸" : "▶"}</button>
  </div>`;
}
function bindTaskRows(container) {
  container.querySelectorAll(".task").forEach((row) => {
    const id = row.dataset.id;
    row.querySelector('[data-act="toggle"]').addEventListener("click", () => {
      const t = state.tasks.find((x) => x.id === id);
      t.done = !t.done;
      if (t.done) { gainXP(10); toast("完成一项，毛毛 +10 经验 🎉"); }
      save(); renderAll();
    });
    row.querySelector('[data-act="edit"]').addEventListener("click", () => openTaskSheet(id));
    row.querySelector('[data-act="play"]').addEventListener("click", () => {
      if (state.timer && state.timer.taskId === id && state.timer.running) {
        pauseTimer(); toast("计时已暂停");
      } else {
        startTimer(id); switchTab("study");
      }
      save(); renderAll();
    });
  });
}
function renderToday() {
  const t = todayKey();
  const viewKey = addDays(t, todayViewOffset);
  const list = tasksOn(viewKey);
  const doneCount = list.filter((x) => x.done).length;
  const pct = list.length ? Math.round(doneCount / list.length * 100) : 0;
  const next = tasksOn(t).find((x) => !x.done);
  const cd = state.mainCountdown, cdDays = daysBetween(t, cd.date);
  const sec = state.secondary, secDays = daysBetween(t, sec.date);
  const mode = MODES[state.mode] || MODES.normal;

  document.getElementById("page-today").innerHTML = `
    <div class="topbar">
      <div class="date">📅 ${fmtDateCN(t)}</div>
      <button class="mode-pill" id="mode-btn">${mode.label} ⌄</button>
    </div>

    <div class="card countdown-card" id="cd-card" title="点按编辑倒计时">
      <div class="pixel-cloud" style="left:18%;top:16px;width:56px;height:16px"></div>
      <div class="pixel-cloud" style="left:44%;top:52px;width:44px;height:13px"></div>
      <div class="cd-bubble">${esc(mode.say)}</div>
      <div class="cd-title">${esc(cd.title)}</div>
      <div class="cd-days">${cdDays >= 0 ? cdDays : 0} <small>DAYS</small></div>
      <div class="cd-target">🚩 ${esc(cd.target)}</div>
      <div class="cd-mascot">${mascotSVG(128)}</div>
      <div class="cd-edit-hint">点卡片可编辑</div>
    </div>

    <div class="card progress-card">
      <div class="row">
        <div style="flex:1;min-width:0">
          <div class="row"><h2>⏱ ${todayViewOffset === 0 ? "今日" : "明日"}进度</h2>
            <span class="spacer"></span>
            <span class="progress-num">${doneCount} / ${list.length}</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          <div class="progress-meta">
            <span>预计 ${fmtDur(plannedSec(list))}</span>
            <span>实际 ${fmtDur(actualSecOn(viewKey))}</span>
          </div>
        </div>
        <button class="btn-start" id="start-study">▶ 开始学习</button>
      </div>
      <div class="next-line">🕐 ${next
        ? `下一项 · ${esc(next.start || "")} ${esc(next.title)}`
        : "今天的任务都完成啦，休息一下吧 🌿"}</div>
    </div>

    <div class="card strip-card" id="sec-card" title="点按编辑">
      <span>📖</span><span><b>${esc(sec.title)}</b>
      <span class="muted"> · ${esc(sec.date.slice(5).replace("-", "/"))}</span></span>
      <span class="strip-days">${secDays >= 0 ? secDays + " 天" : "已到期"}</span>
    </div>

    <div class="card">
      <div class="row"><h2>📋 ${todayViewOffset === 0 ? "今日" : "明日"}任务</h2>
        <span class="spacer"></span>
        <button class="add-btn" id="add-task">＋ 添加</button></div>
      <div class="day-switch">
        <button class="chip ${todayViewOffset === 0 ? "on" : ""}" data-off="0">今日</button>
        <button class="chip ${todayViewOffset === 1 ? "on" : ""}" data-off="1">明日预览</button>
      </div>
      <div class="muted" style="margin:8px 0 2px">${fmtDateCN(viewKey)}${todayViewOffset ? " · 计划预览" : ""}</div>
      ${list.length ? list.map(taskRowHTML).join("")
        : `<div class="empty">这一天还没有任务<br>点右上角「＋ 添加」安排一下吧</div>`}
    </div>`;

  const page = document.getElementById("page-today");
  bindTaskRows(page);
  page.querySelector("#mode-btn").addEventListener("click", openModeSheet);
  page.querySelector("#cd-card").addEventListener("click", () => openCountdownSheet("main"));
  page.querySelector("#sec-card").addEventListener("click", () => openCountdownSheet("secondary"));
  page.querySelector("#add-task").addEventListener("click", () => openTaskSheet(null, viewKey));
  page.querySelector("#start-study").addEventListener("click", () => {
    startTimer(next ? next.id : null); switchTab("study");
  });
  page.querySelectorAll(".day-switch .chip").forEach((el) =>
    el.addEventListener("click", () => { todayViewOffset = Number(el.dataset.off); renderToday(); }));
}

/* ---------- 弹层 ---------- */
function openSheet(html) {
  document.getElementById("sheet-content").innerHTML = html;
  document.getElementById("sheet-backdrop").hidden = false;
}
function closeSheet() { document.getElementById("sheet-backdrop").hidden = true; }
document.getElementById("sheet-backdrop").addEventListener("click", (e) => {
  if (e.target.id === "sheet-backdrop") closeSheet();
});

function openModeSheet() {
  openSheet(`<h3>选择模式</h3>` + Object.entries(MODES).map(([k, m]) =>
    `<button class="menu-btn" data-mode="${k}">${m.label}
       ${state.mode === k ? '<span class="arrow">✓</span>' : ""}</button>`).join(""));
  document.querySelectorAll("[data-mode]").forEach((el) =>
    el.addEventListener("click", () => {
      state.mode = el.dataset.mode; save(); closeSheet(); renderAll();
    }));
}

function openCountdownSheet(which) {
  const isMain = which === "main";
  const d = isMain ? state.mainCountdown : state.secondary;
  openSheet(`<h3>${isMain ? "编辑主倒计时" : "编辑重要事项"}</h3>
    <div class="field"><label>标题</label>
      <input id="f-title" value="${esc(d.title)}" placeholder="如：IELTS 考试倒计时"></div>
    <div class="field"><label>日期</label>
      <input id="f-date" type="date" value="${esc(d.date)}"></div>
    ${isMain ? `<div class="field"><label>目标</label>
      <input id="f-target" value="${esc(d.target)}" placeholder="如：目标 Overall 7.0"></div>` : ""}
    <div class="sheet-btns"><button class="btn-main" id="f-save">保存</button></div>`);
  document.getElementById("f-save").addEventListener("click", () => {
    d.title = document.getElementById("f-title").value.trim() || d.title;
    d.date = document.getElementById("f-date").value || d.date;
    if (isMain) d.target = document.getElementById("f-target").value.trim();
    save(); closeSheet(); renderAll(); toast("已保存 ✓");
  });
}

function openTaskSheet(id, presetDate) {
  const t = id ? state.tasks.find((x) => x.id === id) : null;
  let category = t ? t.category : "学习";
  openSheet(`<h3>${t ? "编辑任务" : "添加任务"}</h3>
    <div class="field"><label>任务内容</label>
      <input id="f-title" value="${esc(t ? t.title : "")}" placeholder="如：会计 Ch1–2，会计等式、分录"></div>
    <div class="field"><label>日期</label>
      <input id="f-date" type="date" value="${esc(t ? t.date : (presetDate || todayKey()))}"></div>
    <div class="field-2">
      <div class="field"><label>开始</label>
        <input id="f-start" type="time" value="${esc(t ? t.start : "09:30")}"></div>
      <div class="field"><label>结束</label>
        <input id="f-end" type="time" value="${esc(t ? t.end : "10:30")}"></div>
    </div>
    <div class="field"><label>分类</label>
      <div class="cat-pick">${CATEGORIES.map((c) =>
        `<button class="chip cat-chip ${c.name === category ? "on" : ""}" data-cat="${c.name}"
           style="${c.name === category ? "" : `background:${c.bg};color:${c.ink};border-color:transparent`}">
           ${c.name}</button>`).join("")}</div></div>
    <div class="sheet-btns">
      ${t ? '<button class="btn-delete" id="f-delete">删除</button>' : ""}
      <button class="btn-main" id="f-save">${t ? "保存修改" : "添加任务"}</button>
    </div>`);
  document.querySelectorAll(".cat-chip").forEach((el) =>
    el.addEventListener("click", () => {
      category = el.dataset.cat;
      document.querySelectorAll(".cat-chip").forEach((x) => {
        const c = catOf(x.dataset.cat), on = x.dataset.cat === category;
        x.classList.toggle("on", on);
        x.style.cssText = on ? "" : `background:${c.bg};color:${c.ink};border-color:transparent`;
      });
    }));
  document.getElementById("f-save").addEventListener("click", () => {
    const title = document.getElementById("f-title").value.trim();
    if (!title) { toast("先写一下任务内容吧"); return; }
    const data = {
      title, category,
      date: document.getElementById("f-date").value || todayKey(),
      start: document.getElementById("f-start").value,
      end: document.getElementById("f-end").value
    };
    if (t) Object.assign(t, data);
    else state.tasks.push({ id: uid(), done: false, actualSec: 0, ...data });
    save(); closeSheet(); renderAll(); toast(t ? "已保存 ✓" : "任务添加好啦 🎉");
  });
  const del = document.getElementById("f-delete");
  if (del) del.addEventListener("click", () => {
    if (!confirm("删除这个任务吗？")) return;
    state.tasks = state.tasks.filter((x) => x.id !== id);
    save(); closeSheet(); renderAll(); toast("已删除");
  });
  setTimeout(() => document.getElementById("f-title").focus(), 60);
}

/* ---------- 日历页 ---------- */
let calCursor = todayKey().slice(0, 7); // YYYY-MM
let calSelected = todayKey();
function renderCalendar() {
  const [y, m] = calCursor.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const startOffset = first.getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const daysPrev = new Date(y, m - 1, 0).getDate();
  let cells = "";
  for (let i = 0; i < 42; i++) {
    const dayNum = i - startOffset + 1;
    let key, label, other = false;
    if (dayNum < 1) { label = daysPrev + dayNum; key = dateKey(new Date(y, m - 2, label)); other = true; }
    else if (dayNum > daysInMonth) { label = dayNum - daysInMonth; key = dateKey(new Date(y, m, label)); other = true; }
    else { label = dayNum; key = `${calCursor}-${pad(dayNum)}`; }
    const list = tasksOn(key);
    const dots = [...new Set(list.map((t) => catOf(t.category).dot))].slice(0, 3)
      .map((d) => `<span class="dot" style="background:${d}"></span>`).join("");
    const allDone = list.length > 0 && list.every((t) => t.done);
    cells += `<button class="cal-day ${other ? "other" : ""} ${key === todayKey() ? "today" : ""}
      ${key === calSelected ? "sel" : ""}" data-key="${key}">${label}
      ${allDone ? '<span class="alldone">✓</span>' : ""}
      <span class="dots">${dots}</span></button>`;
    if (i >= startOffset + daysInMonth - 1 && (i + 1) % 7 === 0) break;
  }
  const selList = tasksOn(calSelected);
  document.getElementById("page-calendar").innerHTML = `
    <div class="topbar"><div class="date">📅 日历</div></div>
    <div class="card">
      <div class="cal-head">
        <button class="cal-nav" id="cal-prev">‹</button>
        <b>${y} 年 ${m} 月</b>
        <button class="cal-nav" id="cal-next">›</button>
      </div>
      <div class="cal-grid">
        ${WEEK.map((w) => `<div class="cal-dow">${w}</div>`).join("")}${cells}
      </div>
    </div>
    <div class="card">
      <div class="row"><h2>📋 ${fmtDateCN(calSelected)}</h2><span class="spacer"></span>
        <button class="add-btn" id="cal-add">＋ 添加</button></div>
      ${selList.length ? selList.map(taskRowHTML).join("")
        : `<div class="empty">这一天还没有任务</div>`}
    </div>`;
  const page = document.getElementById("page-calendar");
  bindTaskRows(page);
  const move = (n) => {
    const d = new Date(y, m - 1 + n, 1);
    calCursor = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; renderCalendar();
  };
  page.querySelector("#cal-prev").addEventListener("click", () => move(-1));
  page.querySelector("#cal-next").addEventListener("click", () => move(1));
  page.querySelector("#cal-add").addEventListener("click", () => openTaskSheet(null, calSelected));
  page.querySelectorAll(".cal-day").forEach((el) =>
    el.addEventListener("click", () => {
      calSelected = el.dataset.key;
      calCursor = calSelected.slice(0, 7);
      renderCalendar();
    }));
}

/* ---------- 学习计时 ---------- */
function timerElapsed() {
  const tm = state.timer;
  if (!tm) return 0;
  return tm.accumulatedSec + (tm.running ? (Date.now() - tm.startedAt) / 1000 : 0);
}
function startTimer(taskId, targetSec = null) {
  if (state.timer && state.timer.taskId === taskId && !state.timer.running) {
    state.timer.running = true;
    state.timer.startedAt = Date.now();
    if (targetSec) state.timer.targetSec = targetSec;
  } else {
    if (state.timer && timerElapsed() >= 5) finishTimer(true); // 先结算上一段
    state.timer = { taskId, startedAt: Date.now(), accumulatedSec: 0, running: true, targetSec };
  }
  save();
}
function pauseTimer() {
  const tm = state.timer;
  if (!tm || !tm.running) return;
  tm.accumulatedSec = timerElapsed();
  tm.running = false;
  save();
}
function finishTimer(silent = false) {
  const tm = state.timer;
  if (!tm) return;
  const sec = Math.round(timerElapsed());
  state.timer = null;
  if (sec >= 5) {
    state.sessions.push({ id: uid(), date: todayKey(), taskId: tm.taskId, seconds: sec });
    const t = state.tasks.find((x) => x.id === tm.taskId);
    if (t) t.actualSec += sec;
    gainXP(Math.floor(sec / 60)); // 每学习 1 分钟 +1 经验
    if (!silent) toast(`记录完成：${fmtDur(sec)}，毛毛变强了 💪`);
  } else if (!silent) toast("太短啦，还没有记录");
  save();
}
function gainXP(n) { if (n > 0) state.pet.xp += n; }

let studyPreset = null; // null=正计时，数字=倒计时分钟
function renderStudy() {
  const tm = state.timer;
  const task = tm && state.tasks.find((x) => x.id === tm.taskId);
  const todaySessions = state.sessions.filter((s) => s.date === todayKey());
  const options = tasksOn(todayKey()).filter((t) => !t.done);
  document.getElementById("page-study").innerHTML = `
    <div class="topbar"><div class="date">📖 学习计时</div>
      <span class="muted">今日已学 <b>${fmtDur(actualSecOn(todayKey()))}</b></span></div>
    <div class="card">
      <div class="timer-face">
        <div class="timer-label">${tm
          ? (task ? esc(task.title) : "自由学习") + (tm.running ? " · 计时中" : " · 已暂停")
          : "选一个任务，或者直接开始自由学习"}</div>
        <div class="timer-time" id="timer-time">${fmtClock(
          tm && tm.targetSec ? Math.max(0, tm.targetSec - timerElapsed()) : timerElapsed())}</div>
        ${tm && tm.targetSec ? '<div class="muted">专注倒计时</div>' : ""}
      </div>
      ${!tm ? `<div class="preset-row">
          <button class="chip ${studyPreset === null ? "on" : ""}" data-preset="">正计时</button>
          ${[25, 45, 60].map((n) =>
            `<button class="chip ${studyPreset === n ? "on" : ""}" data-preset="${n}">专注 ${n} 分钟</button>`).join("")}
        </div>
        <div class="field"><label>关联任务（可选）</label>
          <select id="study-task">
            <option value="">自由学习</option>
            ${options.map((t) => `<option value="${t.id}">${esc(t.start || "")} ${esc(t.title)}</option>`).join("")}
          </select></div>` : ""}
      <div class="timer-btns">
        ${!tm ? `<button class="btn-main" id="tm-start">▶ 开始学习</button>`
          : tm.running
            ? `<button class="btn-ghost" id="tm-pause">⏸ 暂停</button>
               <button class="btn-main" id="tm-finish">✓ 完成并记录</button>`
            : `<button class="btn-main" id="tm-resume">▶ 继续</button>
               <button class="btn-ghost" id="tm-finish">✓ 完成并记录</button>`}
      </div>
    </div>
    <div class="card">
      <h2>🕐 今日学习记录</h2>
      ${todaySessions.length ? todaySessions.slice().reverse().map((s) => {
        const t = state.tasks.find((x) => x.id === s.taskId);
        return `<div class="session-row"><span>${esc(t ? t.title : "自由学习")}</span>
          <b>${fmtDur(s.seconds)}</b></div>`;
      }).join("") : `<div class="empty">今天还没有学习记录<br>开始第一段专注吧</div>`}
    </div>`;
  const page = document.getElementById("page-study");
  page.querySelectorAll("[data-preset]").forEach((el) =>
    el.addEventListener("click", () => {
      studyPreset = el.dataset.preset ? Number(el.dataset.preset) : null;
      renderStudy();
    }));
  const on = (sel, fn) => { const el = page.querySelector(sel); if (el) el.addEventListener("click", fn); };
  on("#tm-start", () => {
    const sel = page.querySelector("#study-task");
    startTimer(sel && sel.value ? sel.value : null, studyPreset ? studyPreset * 60 : null);
    renderAll();
  });
  on("#tm-pause", () => { pauseTimer(); renderAll(); });
  on("#tm-resume", () => { startTimer(state.timer.taskId); renderAll(); });
  on("#tm-finish", () => { finishTimer(); renderAll(); });
}
/* 计时器每秒刷新（仅学习页可见时更新数字） */
setInterval(() => {
  const el = document.getElementById("timer-time");
  if (!el || currentTab !== "study" || !state.timer) return;
  const tm = state.timer;
  if (tm.targetSec && timerElapsed() >= tm.targetSec) {
    finishTimer();
    toast("专注时间到啦，休息一下 🎉");
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    renderAll(); return;
  }
  el.textContent = fmtClock(tm.targetSec
    ? Math.max(0, tm.targetSec - timerElapsed()) : timerElapsed());
}, 500);

/* ---------- 宠物页 ---------- */
function petLevel() {
  const xp = state.pet.xp;
  const level = Math.floor(Math.sqrt(xp / 100)) + 1;
  const curBase = (level - 1) ** 2 * 100, nextBase = level ** 2 * 100;
  return { level, into: xp - curBase, need: nextBase - curBase };
}
function renderPet() {
  const { level, into, need } = petLevel();
  const t = todayKey();
  const list = tasksOn(t), done = list.filter((x) => x.done).length;
  const say = list.length && done === list.length ? "今天任务全清，你太棒啦！"
    : done > 0 ? `已经完成 ${done} 项啦，继续冲！`
    : "完成任务和学习，我就会长大哦 🌱";
  const fed = state.pet.fedOn === t, played = state.pet.playedOn === t;
  document.getElementById("page-pet").innerHTML = `
    <div class="topbar"><div class="date">💗 我的宠物</div></div>
    <div class="card pet-stage">
      <div class="pet-say">${esc(say)}</div>
      <div>${mascotSVG(190)}</div>
      <div class="pet-name">${esc(state.pet.name)} <span class="muted">Lv.${level}</span></div>
      <div class="xp-track"><div class="xp-fill" style="width:${Math.round(into / need * 100)}%"></div></div>
      <div class="muted">经验 ${into} / ${need} · 累计 ${state.pet.xp} XP</div>
      <div class="pet-actions">
        <button class="btn-ghost" id="pet-feed" ${fed ? "disabled style='opacity:.45'" : ""}>
          🍎 ${fed ? "今天喂过啦" : "喂食 +5"}</button>
        <button class="btn-ghost" id="pet-play" ${played ? "disabled style='opacity:.45'" : ""}>
          🎾 ${played ? "今天玩过啦" : "陪玩 +5"}</button>
      </div>
    </div>
    <div class="card">
      <h2>🌱 怎么让毛毛长大？</h2>
      <div class="session-row"><span>完成一个任务</span><b>+10 XP</b></div>
      <div class="session-row"><span>学习计时</span><b>每分钟 +1 XP</b></div>
      <div class="session-row"><span>每天喂食 / 陪玩</span><b>各 +5 XP</b></div>
      <button class="menu-btn" id="pet-rename">✏️ 给宠物改名<span class="arrow">›</span></button>
    </div>`;
  const page = document.getElementById("page-pet");
  const act = (sel, key) => {
    const el = page.querySelector(sel);
    if (el) el.addEventListener("click", () => {
      state.pet[key] = t; gainXP(5); save(); renderAll(); toast("毛毛很开心 💗");
    });
  };
  act("#pet-feed", "fedOn"); act("#pet-play", "playedOn");
  page.querySelector("#pet-rename").addEventListener("click", () => {
    openSheet(`<h3>给宠物改名</h3>
      <div class="field"><label>名字</label>
        <input id="f-petname" value="${esc(state.pet.name)}"></div>
      <div class="sheet-btns"><button class="btn-main" id="f-save">保存</button></div>`);
    document.getElementById("f-save").addEventListener("click", () => {
      state.pet.name = document.getElementById("f-petname").value.trim() || state.pet.name;
      save(); closeSheet(); renderAll();
    });
  });
}

/* ---------- 统计页 ---------- */
function renderStats() {
  const t = todayKey();
  const week = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
  const weekSec = week.map((k) => actualSecOn(k));
  const maxSec = Math.max(...weekSec, 60);
  const weekTasks = state.tasks.filter((x) => week.includes(x.date));
  const weekDone = weekTasks.filter((x) => x.done).length;
  const rate = weekTasks.length ? Math.round(weekDone / weekTasks.length * 100) : 0;
  let streak = 0;
  for (let k = t; ; k = addDays(k, -1)) {
    const list = tasksOn(k);
    if (list.length && list.some((x) => x.done)) streak++;
    else if (k === t) continue;
    else break;
    if (streak > 365) break;
  }
  const totalSec = state.sessions.reduce((s, x) => s + x.seconds, 0);
  const catSec = CATEGORIES.map((c) => ({
    ...c,
    sec: state.tasks.filter((x) => x.category === c.name)
      .reduce((s, x) => s + x.actualSec, 0)
  })).filter((c) => c.sec > 0).sort((a, b) => b.sec - a.sec);
  const catMax = Math.max(...catSec.map((c) => c.sec), 1);

  document.getElementById("page-stats").innerHTML = `
    <div class="topbar"><div class="date">📊 统计</div></div>
    <div class="stat-grid">
      <div class="stat-box"><div class="num">${fmtDur(actualSecOn(t))}</div><div class="lab">今日学习</div></div>
      <div class="stat-box"><div class="num">${rate}%</div><div class="lab">本周任务完成率</div></div>
      <div class="stat-box"><div class="num">${streak} 天</div><div class="lab">连续打卡</div></div>
      <div class="stat-box"><div class="num">${fmtDur(totalSec)}</div><div class="lab">累计学习</div></div>
    </div>
    <div class="card"><h2>📈 近 7 天学习时长</h2>
      <div class="bar-chart">${week.map((k, i) => `
        <div class="bar-col">
          <span class="bar-val">${weekSec[i] ? Math.round(weekSec[i] / 60) + "m" : ""}</span>
          <div class="bar ${k === t ? "today" : ""}"
            style="height:${Math.max(3, weekSec[i] / maxSec * 78)}%"></div>
          <span class="bar-lab">${k === t ? "今天" : "周" + WEEK[new Date(k + "T00:00:00").getDay()]}</span>
        </div>`).join("")}</div>
    </div>
    <div class="card"><h2>🏷️ 分类学习时长</h2>
      ${catSec.length ? catSec.map((c) => `
        <div class="cat-row"><span class="tag" style="background:${c.bg};color:${c.ink}">${c.name}</span>
          <div class="cat-bar"><i style="width:${c.sec / catMax * 100}%;background:${c.dot}"></i></div>
          <b>${fmtDur(c.sec)}</b></div>`).join("")
        : `<div class="empty">用学习计时记录后，这里会显示分类占比</div>`}
    </div>
    <div class="card"><h2>🗂️ 数据管理</h2>
      <button class="menu-btn" id="data-export">⬇️ 导出备份（JSON）<span class="arrow">›</span></button>
      <button class="menu-btn" id="data-import">⬆️ 导入备份<span class="arrow">›</span></button>
      <button class="menu-btn danger" id="data-reset">🗑️ 清空全部数据<span class="arrow">›</span></button>
      <div class="muted" style="margin-top:10px">数据只保存在这台设备的浏览器里，建议定期导出备份。</div>
    </div>`;
  const page = document.getElementById("page-stats");
  page.querySelector("#data-export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `成长计划备份-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("备份已导出 ✓");
  });
  page.querySelector("#data-import").addEventListener("click", () => {
    const input = document.createElement("input");
    input.type = "file"; input.accept = "application/json,.json";
    input.addEventListener("change", () => {
      const file = input.files[0];
      if (!file) return;
      file.text().then((text) => {
        const data = JSON.parse(text);
        if (!data || !Array.isArray(data.tasks)) throw new Error("bad backup");
        if (!confirm("导入将覆盖当前全部数据，确定吗？")) return;
        state = data; save(); renderAll(); toast("导入成功 🎉");
      }).catch(() => toast("这个文件不是有效的备份"));
    });
    input.click();
  });
  page.querySelector("#data-reset").addEventListener("click", () => {
    if (!confirm("确定清空全部数据吗？此操作不可恢复，建议先导出备份。")) return;
    state = seedState(); state.tasks = []; save(); renderAll(); toast("已清空");
  });
}

/* ---------- 启动 ---------- */
renderAll();
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("sw.js").catch(() => {}));
}
