const PROJECT_REF = "tembhygubmpmjfisicko";
const API_BASE_URL = `https://${PROJECT_REF}.supabase.co/rest/v1`;
const API_KEY = "sb_publishable_waGiOv5GwwzFcIzWpAm-9w_qUuClTqW";
const TEAM_ADMIN_PIN = "2027";
const STORAGE_KEY = "rattles_shiloh_v3";
const ROW_ID = "main";

const DEFAULT_MEMBERS = [
  "1. Chirchir", "2. Naomi", "3. Alvin", "4. Shaddy", "5. Makolo",
  "6. Abbie", "7. Peris", "8. Sandra", "9. Winnie", "10. Edwin",
  "11. Grace", "12. Mary Paul", "13. Mitchelle", "14. Dalvo",
  "15. Philgona", "16. James", "17. Shii"
];

const $ = (id) => document.getElementById(id);

function requireAdminPin(actionLabel = "save changes") {
  if (!TEAM_ADMIN_PIN) return true;
  const entered = prompt(`Enter Team Admin PIN to ${actionLabel}:`);
  if (entered === null) return false;
  if (entered !== TEAM_ADMIN_PIN) {
    alert("Incorrect PIN.");
    return false;
  }
  return true;
}

function defaultMonth() {
  const d = new Date();
  if (d.getFullYear() === 2026 && d.getMonth() === 11) return "2027-01";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function normalizeState(raw) {
  const members = Array.isArray(raw?.members)
    ? raw.members.map((m) => (typeof m === "string" ? m : m?.name || "")).filter(Boolean)
    : [...DEFAULT_MEMBERS];
  return {
    members: members.length ? members : [...DEFAULT_MEMBERS],
    targetKes: Number(raw?.targetKes) || 200,
    checkins: Array.isArray(raw?.checkins) ? raw.checkins : [],
    contributions: raw?.contributions && typeof raw.contributions === "object" ? raw.contributions : {}
  };
}

function loadLocalState() {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (s) return normalizeState(s);
  } catch {}
  return normalizeState({});
}

let state = loadLocalState();
let selectedMonth = defaultMonth();

const setSyncStatus = (t) => {
  if ($("sync-status")) $("sync-status").textContent = t;
};

async function pullFromCloud() {
  setSyncStatus("Syncing team data...");
  try {
    const res = await fetch(`${API_BASE_URL}/shiloh_tracker?id=eq.${ROW_ID}&select=data`, {
      headers: { apikey: API_KEY }
    });
    if (!res.ok) return setSyncStatus(`Sync error (${res.status}): ${await res.text()}`);
    const rows = await res.json();
    if (rows.length && rows[0].data) {
      state = normalizeState(rows[0].data);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      renderAll();
      loadFormForSelection();
      setSyncStatus("Live synced across team");
    } else {
      await pushToCloud();
    }
  } catch (err) {
    setSyncStatus(`Network error: ${err.message}`);
  }
}

async function pushToCloud() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  setSyncStatus("Saving to cloud...");
  try {
    const res = await fetch(`${API_BASE_URL}/shiloh_tracker?on_conflict=id`, {
      method: "POST",
      headers: {
        apikey: API_KEY,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates"
      },
      body: JSON.stringify({ id: ROW_ID, data: state, updated_at: new Date().toISOString() })
    });
    if (!res.ok) return setSyncStatus(`Cloud save error (${res.status}): ${await res.text()}`);
    setSyncStatus("Live synced across team");
  } catch (err) {
    setSyncStatus(`Saved locally (offline: ${err.message})`);
  }
}
function makeCell(text, opts = {}) {
  const cell = document.createElement("td");
  if (opts.colspan) cell.colSpan = opts.colspan;
  if (opts.muted) cell.style.color = "#666";
  if (opts.badge || opts.bold) {
    const s = document.createElement(opts.bold ? "strong" : "span");
    if (opts.badge) s.className = `badge ${opts.badge}`;
    s.textContent = text;
    cell.appendChild(s);
  } else {
    cell.textContent = text;
  }
  return cell;
}

function scorePractice(status) {
  const map = {
    Excused: { exp: 0, att: 0, punc: 0, early: 0 },
    Absent: { exp: 1, att: 0, punc: 0, early: 0 },
    Late: { exp: 1, att: 1, punc: 0, early: 0 },
    "On Time": { exp: 1, att: 1, punc: 1, early: 0 },
    Early: { exp: 1, att: 1, punc: 1, early: 1 }
  };
  return map[status] || { exp: 0, att: 0, punc: 0, early: 0 };
}

function populateSelects() {
  for (const id of ["member-select", "contrib-member"]) {
    const sel = $(id);
    const prev = sel.value;
    sel.innerHTML = "";
    for (const m of state.members) {
      const opt = document.createElement("option");
      opt.value = m;
      opt.textContent = m;
      sel.appendChild(opt);
    }
    if (state.members.includes(prev)) sel.value = prev;
  }
}

function loadFormForSelection() {
  const member = $("member-select").value;
  const week = $("week-select").value;
  const found = state.checkins.find(
    (c) => c.month === selectedMonth && c.week === week && c.member === member
  );
  document.querySelectorAll("#prayer-days input").forEach((cb) => {
    cb.checked = found ? found.prayerDays.includes(cb.value) : false;
  });
  $("prayer-note").value = found?.prayerNote || "";
  $("prac-mon").value = found?.prac?.Mon || "On Time";
  $("prac-wed").value = found?.prac?.Wed || "On Time";
  $("prac-sat").value = found?.prac?.Sat || "On Time";
  $("bible-days").value = found?.bibleDays ?? 5;
  $("bible-note").value = found?.bibleNote || "";
}

function renderLogs() {
  $("month-label").textContent = selectedMonth;
  const list = $("logs-list");
  const logs = state.checkins.filter((c) => c.month === selectedMonth);
  list.innerHTML = "";

  if (!logs.length) {
    const p = document.createElement("p");
    p.style.cssText = "color:#666;font-size:0.88rem;";
    p.textContent = `No check-ins logged for ${selectedMonth} yet.`;
    return list.appendChild(p);
  }

  for (const log of logs) {
    const item = document.createElement("div");
    item.className = "log-item";

    const info = document.createElement("div");
    const strong = document.createElement("strong");
    strong.textContent = `${log.member} · ${log.week}`;
    info.append(strong, document.createElement("br"));

    const sub = document.createElement("span");
    sub.style.color = "#5e6778";
    sub.textContent = `Prayers: ${log.prayerDays.length}/4 | Practice: Mon (${log.prac.Mon}), Wed (${log.prac.Wed}), Sat (${log.prac.Sat}) | Bible: ${log.bibleDays}/7d`;
    info.appendChild(sub);

    const notes = [
      log.prayerNote && `Prayer: "${log.prayerNote}"`,
      log.bibleNote && `Word: "${log.bibleNote}"`
    ].filter(Boolean).join(" · ");

    if (notes) {
      const n = document.createElement("span");
      n.style.cssText = "display:block;color:#0f295c;font-size:0.8rem;";
      n.textContent = notes;
      info.appendChild(n);
    }

    const del = document.createElement("button");
    del.type = "button";
    del.textContent = "Delete";
    del.onclick = async () => {
      if (!requireAdminPin("delete this check-in")) return;
      state.checkins = state.checkins.filter((x) => x.id !== log.id);
      renderAll();
      await pushToCloud();
    };

    item.append(info, del);
    list.appendChild(item);
  }
}

function renderContrib() {
  $("target-display").textContent = state.targetKes;
  $("contrib-amount").value = state.targetKes;
  const tbody = $("contrib-tbody");
  tbody.innerHTML = "";

  for (const member of state.members) {
    const rec = state.contributions[`${selectedMonth}::${member}`] || {
      status: "Pending",
      amount: 0,
      ref: "—"
    };
    const cls = rec.status === "Paid" ? "good" : rec.status === "Partial" ? "warn" : "bad";
    const row = document.createElement("tr");
    row.append(
      makeCell(member, { bold: true }),
      makeCell(rec.status, { badge: cls }),
      makeCell(`KES ${Number(rec.amount).toLocaleString()}`),
      makeCell(rec.ref || "—")
    );
    tbody.appendChild(row);
  }
}

function renderBoard() {
  const tbody = $("board-tbody");
  tbody.innerHTML = "";
  const monthLogs = state.checkins.filter((c) => c.month === selectedMonth);

  for (const member of state.members) {
    const logs = monthLogs.filter((c) => c.member === member);
    const contrib = state.contributions[`${selectedMonth}::${member}`]?.status || "Pending";
    const cCls = contrib === "Paid" ? "good" : contrib === "Partial" ? "warn" : "bad";
    const row = document.createElement("tr");

    if (!logs.length) {
      row.append(
        makeCell(member, { bold: true }),
        makeCell("No weekly check-ins yet", { colspan: 4, muted: true }),
        makeCell(contrib, { badge: cCls })
      );
      tbody.appendChild(row);
      continue;
    }

    let pAtt = 0, pracExp = 0, pracAtt = 0, pracPunc = 0, pracEarly = 0, bible = 0;
    for (const l of logs) {
      pAtt += l.prayerDays.length;
      bible += Number(l.bibleDays) || 0;
      for (const d of ["Mon", "Wed", "Sat"]) {
        const s = scorePractice(l.prac[d]);
        pracExp += s.exp;
        pracAtt += s.att;
        pracPunc += s.punc;
        pracEarly += s.early;
      }
    }

    const pExp = logs.length * 4;
    const bExp = logs.length * 7;

    const puncCell = document.createElement("td");
    puncCell.textContent = `${pracPunc}/${pracAtt} (${pracAtt ? Math.round((pracPunc / pracAtt) * 100) : 0}%) `;
    if (pracEarly) {
      const b = document.createElement("span");
      b.className = "badge good";
      b.textContent = `${pracEarly} Early`;
      puncCell.appendChild(b);
    }

    const nameCell = document.createElement("td");
    const strong = document.createElement("strong");
    strong.textContent = member;
    nameCell.append(strong, ` (${logs.length}w)`);

    row.append(
      nameCell,
      makeCell(`${pAtt}/${pExp} (${Math.round((pAtt / pExp) * 100)}%)`),
      makeCell(`${pracAtt}/${pracExp} (${pracExp ? Math.round((pracAtt / pracExp) * 100) : 0}%)`),
      puncCell,
      makeCell(`${bible}/${bExp}d (${Math.round((bible / bExp) * 100)}%)`),
      makeCell(contrib, { badge: cCls })
    );
    tbody.appendChild(row);
  }
}

function renderMembersTab() {
  $("setting-target").value = state.targetKes;
  const grid = $("roster-grid");
  grid.innerHTML = "";

  state.members.forEach((name, i) => {
    const row = document.createElement("div");
    row.className = "roster-row";
    row.style.gridTemplateColumns = "24px 1fr";
    const num = document.createElement("span");
    num.textContent = `${i + 1}.`;
    const input = document.createElement("input");
    input.type = "text";
    input.value = name;
    row.append(num, input);
    grid.appendChild(row);
  });
}

function renderAll() {
  $("month-select").value = selectedMonth;
  populateSelects();
  renderLogs();
  renderContrib();
  renderBoard();
  renderMembersTab();
}
$("month-select").onchange = (e) => {
  if (e.target.value) {
    selectedMonth = e.target.value;
    loadFormForSelection();
    renderAll();
  }
};

document.querySelectorAll(".tab").forEach((btn) => {
  btn.onclick = () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== `tab-${btn.dataset.tab}`));
    if (btn.dataset.tab === "board" || btn.dataset.tab === "contrib") pullFromCloud();
    else renderAll();
  };
});

$("member-select").onchange = loadFormForSelection;
$("week-select").onchange = loadFormForSelection;

$("checkin-form").onsubmit = async (e) => {
  e.preventDefault();
  if (!requireAdminPin("save weekly check-in")) return;

  const member = $("member-select").value;
  const week = $("week-select").value;
  const entry = {
    id: `${selectedMonth}::${week}::${member}`,
    month: selectedMonth,
    week,
    member,
    prayerDays: Array.from(document.querySelectorAll("#prayer-days input:checked")).map((c) => c.value),
    prayerNote: $("prayer-note").value.trim(),
    prac: {
      Mon: $("prac-mon").value,
      Wed: $("prac-wed").value,
      Sat: $("prac-sat").value
    },
    bibleDays: Number($("bible-days").value) || 0,
    bibleNote: $("bible-note").value.trim()
  };

  await pullFromCloud();
  const idx = state.checkins.findIndex((c) => c.id === entry.id);
  if (idx >= 0) state.checkins[idx] = entry;
  else state.checkins.push(entry);

  renderAll();
  loadFormForSelection();
  await pushToCloud();
  $("checkin-msg").textContent = `Saved ${member}'s ${week} check-in!`;
  setTimeout(() => ($("checkin-msg").textContent = ""), 3000);
};

$("contrib-form").onsubmit = async (e) => {
  e.preventDefault();
  if (!requireAdminPin("save contribution")) return;

  const member = $("contrib-member").value;
  const record = {
    status: $("contrib-status").value,
    amount: Number($("contrib-amount").value) || 0,
    ref: $("contrib-ref").value.trim()
  };

  await pullFromCloud();
  state.contributions[`${selectedMonth}::${member}`] = record;
  renderAll();
  await pushToCloud();
  $("contrib-msg").textContent = `Updated ${member}'s contribution!`;
  setTimeout(() => ($("contrib-msg").textContent = ""), 3000);
};

$("save-members-btn").onclick = async () => {
  if (!requireAdminPin("update members & target")) return;

  state.members = Array.from(document.querySelectorAll("#roster-grid input")).map(
    (inp, i) => inp.value.trim() || `Member ${String(i + 1).padStart(2, "0")}`
  );
  state.targetKes = Number($("setting-target").value) || 200;
  renderAll();
  await pushToCloud();
  $("members-msg").textContent = `Saved ${state.members.length} members & target!`;
  setTimeout(() => ($("members-msg").textContent = ""), 3000);
};

renderAll();
loadFormForSelection();
pullFromCloud();