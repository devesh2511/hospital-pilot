// HOSPIQ clickable prototype — plain JS, no dependencies.
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const START = "language";
  const screens = $$(".screen");
  const ids = screens.map((s) => s.id);

  // Prototype state (only what the screens need to stay consistent)
  const state = {
    flow: "new",               // "new" (create account) or "login"
    date: "11 December 2026",
    slot: null,
    method: "UPI",
  };

  /* ---------- Routing (hash based, so browser back works) ---------- */
  function show(id) {
    if (!ids.includes(id)) id = START;
    screens.forEach((s) => s.classList.toggle("active", s.id === id));
    const active = document.getElementById(id);
    const body = $(".body", active);
    if (body) body.scrollTop = 0;
    $$("#panel-links a").forEach((a) => a.classList.toggle("current", a.dataset.id === id));
    onEnter(id);
  }
  function go(id) {
    if (location.hash.slice(1) === id) show(id);
    else location.hash = id;
  }
  window.addEventListener("hashchange", () => show(location.hash.slice(1)));

  /* ---------- Back button in every top bar except the first screen ---------- */
  screens.forEach((s) => {
    if (s.id === START) return;
    const bar = $(".topbar", s);
    const b = document.createElement("button");
    b.className = "back";
    b.setAttribute("aria-label", "Back");
    b.innerHTML = '<svg><use href="#i-back"/></svg>';
    b.addEventListener("click", () => {
      if (history.length > 1) history.back();
      else go(START);
    });
    bar.appendChild(b);
  });

  /* ---------- Presenter panel ---------- */
  const groups = {};
  screens.forEach((s) => {
    const g = s.dataset.group || "Other";
    (groups[g] = groups[g] || []).push(s);
  });
  const panel = $("#panel-links");
  Object.entries(groups).forEach(([name, list]) => {
    const h = document.createElement("h2");
    h.textContent = name;
    panel.appendChild(h);
    list.forEach((s) => {
      const a = document.createElement("a");
      a.href = "#" + s.id;
      a.dataset.id = s.id;
      a.textContent = s.dataset.title || s.id;
      panel.appendChild(a);
    });
  });
  $("[data-restart]").addEventListener("click", resetAll);

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
  }

  /* ---------- Bind helpers ---------- */
  function bind(key, value) {
    $$(`[data-bind="${key}"]`).forEach((el) => (el.textContent = value));
  }

  /* ---------- Radio-style groups ---------- */
  $$("[data-radio-group]").forEach((group) => {
    const useSelected = group.hasAttribute("data-select-style");
    const items = $$(":scope > button", group);
    items.forEach((btn) =>
      btn.addEventListener("click", () => {
        items.forEach((b) => b.classList.remove("checked", "selected"));
        btn.classList.add(useSelected ? "selected" : "checked");
        group.dispatchEvent(new CustomEvent("pick", { detail: btn }));
      })
    );
  });

  /* ---------- Global click handling ---------- */
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-go],[data-toast],[data-action],[data-report]");
    if (!el) return;
    if (el.dataset.flow) state.flow = el.dataset.flow;
    if (el.dataset.toast) toast(el.dataset.toast);
    if (el.dataset.report) openReport(el.dataset.report);
    if (el.dataset.action) actions[el.dataset.action]();
    if (el.dataset.go) go(el.dataset.go);
  });

  const actions = {
    verify() {
      const code = $$("#otp-boxes input").map((i) => i.value).join("");
      if (code.length && code.length < 6) return toast("Please enter all 6 digits");
      go(state.flow === "login" ? "home" : "personal");
    },
    "submit-reg"() {
      if (!$("#agree").classList.contains("checked")) return toast("Please agree to the privacy policy");
      toast("Registration complete");
      go("home");
    },
    pay() {
      const picked = $('[data-radio-group="pay"] .checked');
      if (!picked) return toast("Please select a payment method");
      state.method = picked.dataset.value;
      bind("method", state.method);
      go("paid");
    },
  };

  /* ---------- OTP boxes: auto-advance, backspace, paste ---------- */
  const otp = $$("#otp-boxes input");
  otp.forEach((input, i) => {
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(-1);
      if (input.value && otp[i + 1]) otp[i + 1].focus();
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !input.value && otp[i - 1]) otp[i - 1].focus();
      if (e.key === "Enter") actions.verify();
    });
    input.addEventListener("paste", (e) => {
      const digits = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
      if (!digits) return;
      e.preventDefault();
      otp.forEach((box, j) => (box.value = digits[j] || ""));
      otp[Math.min(digits.length, 5)].focus();
    });
  });

  /* ---------- Agree toggle + blood group dropdown ---------- */
  $("#agree").addEventListener("click", (e) => e.currentTarget.classList.toggle("checked"));
  const blood = $("#blood");
  $(".select-head", blood).addEventListener("click", () => blood.classList.toggle("open"));
  $(".select-list", blood).addEventListener("pick", (e) => {
    $("#blood-value").textContent = $("span", e.detail).textContent;
    setTimeout(() => blood.classList.remove("open"), 250);
  });

  /* ---------- Departments: search filter ---------- */
  $("#dept-search").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    $$("#dept-grid .btn").forEach((b) => {
      b.style.visibility = !q || b.textContent.toLowerCase().includes(q) || "dr. r. mehta".includes(q) ? "" : "hidden";
    });
  });

  /* ---------- Doctor: date + slot ---------- */
  const dateInput = $("#date-input");
  dateInput.addEventListener("change", () => {
    if (!dateInput.value) return;
    const d = new Date(dateInput.value + "T00:00:00");
    state.date = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    $("#date-label").textContent = state.date;
  });
  dateInput.addEventListener("click", () => dateInput.showPicker && dateInput.showPicker());

  const slotBtns = $$("#slots .btn");
  slotBtns.forEach((b) =>
    b.addEventListener("click", () => {
      slotBtns.forEach((x) => x.classList.remove("selected"));
      b.classList.add("selected");
      state.slot = b.textContent.trim();
      const shortDate = state.date.replace(/\s\d{4}$/, "");
      bind("when", `${shortDate} · ${state.slot}`);
      bind("time", state.slot);
      setTimeout(() => go("booked"), 280);
    })
  );

  /* ---------- Queue: live-ish countdown ---------- */
  let queueTimer;
  function startQueue() {
    clearInterval(queueTimer);
    let now = 20, ahead = 3, mins = 35;
    const render = () => {
      $("#q-now").textContent = "A0" + now;
      $("#q-ahead").textContent = ahead;
      $("#q-mins").textContent = mins;
    };
    render();
    queueTimer = setInterval(() => {
      if (ahead === 0) return clearInterval(queueTimer);
      now += 1; ahead -= 1; mins = Math.max(5, mins - 10);
      render();
      if (ahead === 1) {
        const n = $("#notif");
        n.classList.remove("ping"); void n.offsetWidth; n.classList.add("ping");
        toast("Your turn is approaching!");
      }
    }, 6000);
  }

  /* ---------- Navigation: destination → route ---------- */
  function openRoute(dest) {
    const from = $("#nav-from").value.trim() || "Main Entrance";
    const to = dest || "Cardiology Room 204";
    $("#route-from").value = from;
    $("#route-to").value = to;
    $("#d-from").textContent = from;
    $("#d-to").textContent = to === "Cardiology Room 204" ? "Cardiology · Room 204" : to;
    go("route");
  }
  $$("#destinations .btn").forEach((b) => b.addEventListener("click", () => openRoute(b.textContent.trim())));
  $("#nav-to").addEventListener("keydown", (e) => {
    if (e.key === "Enter") openRoute(e.target.value.trim());
  });

  /* ---------- Reports: filter chips + search + detail ---------- */
  let filter = "all";
  function filterReports() {
    const q = $("#report-search").value.trim().toLowerCase();
    let visible = 0;
    $$("#report-list .rcard").forEach((c) => {
      const ok = (filter === "all" || c.dataset.kind === filter) && c.textContent.toLowerCase().includes(q);
      c.style.display = ok ? "" : "none";
      if (ok) visible++;
    });
    $("#report-empty").style.display = visible ? "none" : "block";
  }
  $$("#chips button").forEach((b) =>
    b.addEventListener("click", () => {
      $$("#chips button").forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      filter = b.dataset.filter;
      filterReports();
    })
  );
  $("#report-search").addEventListener("input", filterReports);

  const REPORTS = {
    cbc: { title: "Complete Blood Count", id: "LAB10245", date: "24 Nov 2026", dept: "Laboratory", file: "CBC_Report.pdf", pages: "2 pages" },
    xray: { title: "Chest X-Ray", id: "RAD10246", date: "20 Nov 2026", dept: "Radiology", file: "Chest_XRay_Report.pdf", pages: "1 page" },
  };
  function openReport(key) {
    const r = REPORTS[key];
    bind("r-title", r.title); bind("r-id", r.id); bind("r-date", r.date);
    bind("r-dept", r.dept); bind("r-file", r.file); bind("r-pages", r.pages);
    go("report");
  }

  /* ---------- Per-screen enter hooks ---------- */
  function onEnter(id) {
    if (id === "otp") {
      otp.forEach((i) => (i.value = ""));
      setTimeout(() => otp[0].focus(), 50);
    }
    if (id === "queue") startQueue();
    else clearInterval(queueTimer);
  }

  /* ---------- Restart ---------- */
  function resetAll() {
    $$("input").forEach((i) => { if (!i.readOnly && i.type !== "date") i.value = ""; });
    $$(".checked, .selected").forEach((el) => el.classList.remove("checked", "selected"));
    $("#blood-value").textContent = "Select blood group";
    blood.classList.remove("open");
    dateInput.value = "2026-12-11";
    $("#date-label").textContent = state.date = "11 December 2026";
    bind("when", "18 November · 4:30 PM");
    bind("time", "4:30 PM");
    bind("method", "UPI");
    $$("#dept-grid .btn").forEach((b) => (b.style.visibility = ""));
    filter = "all";
    $$("#chips button").forEach((x) => x.classList.toggle("on", x.dataset.filter === "all"));
    filterReports();
    go(START);
  }

  /* ---------- Scale the phone to fit the window on desktop ---------- */
  const wrap = $("#phone-wrap");
  const phone = $("#phone");
  // Same rule as the full-screen media query in styles.css
  const fullScreen = window.matchMedia("(max-width: 600px), (pointer: coarse) and (max-height: 500px)");
  function fit() {
    if (fullScreen.matches) {
      wrap.style.width = wrap.style.height = "";
      phone.style.transform = "";
      return;
    }
    // Fit the 412x917 frame to the window; allow a little upscaling for projectors
    const scale = Math.min(1.2, (window.innerHeight - 48) / 917, (window.innerWidth - 48) / 412);
    phone.style.transform = `scale(${scale})`;
    wrap.style.width = 412 * scale + "px";
    wrap.style.height = 917 * scale + "px";
  }
  window.addEventListener("resize", fit);
  fullScreen.addEventListener("change", fit);
  fit();

  show(location.hash.slice(1) || START);
})();
