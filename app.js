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
    slot: null,               // picked time, booked only on "Book …"
    method: "UPI",
  };

  /* ---------- Routing (hash based, so browser back works) ---------- */
  function show(id) {
    if (!ids.includes(id)) id = START;
    screens.forEach((s) => s.classList.toggle("active", s.id === id));
    const active = document.getElementById(id);
    const body = $(".body", active);
    if (body) body.scrollTop = 0;
    const bar = $(".topbar", active);
    if (bar) bar.classList.remove("scrolled");
    $$("#panel-links a").forEach((a) => a.classList.toggle("current", a.dataset.id === id));
    onEnter(id);
  }
  function go(id) {
    if (location.hash.slice(1) === id) show(id);
    else location.hash = id;
  }
  window.addEventListener("hashchange", () => show(location.hash.slice(1)));

  /* ---------- Top bars: back button + patient-facing title ---------- */
  screens.forEach((s) => {
    const bar = $(".topbar", s);
    if (!bar) return;
    if (s.id !== START && !s.hasAttribute("data-root")) {
      const b = document.createElement("button");
      b.className = "back";
      b.setAttribute("aria-label", "Back");
      b.innerHTML = '<svg class="ico"><use href="#i-back"/></svg>';
      b.addEventListener("click", () => {
        if (history.length > 1) history.back();
        else go(START);
      });
      bar.appendChild(b);
    }
    if (s.dataset.head) {
      const t = document.createElement("p");
      t.className = "bar-title";
      t.textContent = s.dataset.head;
      bar.appendChild(t);
    }
    // hairline under the bar once content scrolls beneath it
    const body = $(".body", s);
    body.addEventListener("scroll", () => bar.classList.toggle("scrolled", body.scrollTop > 4), { passive: true });
  });

  /* ---------- Bottom tab bar on the main screens ---------- */
  const TABS = [
    ["home", "home", "Home", "i-home"],
    ["token", "queue", "My token", "i-ticket"],
    ["way", "navigation", "Find way", "i-way"],
    ["bills", "bills", "Bills", "i-receipt"],
    ["health", "health", "Health", "i-pulse"],
  ];
  screens.forEach((s) => {
    const current = s.dataset.tab;
    if (!current) return;
    const nav = document.createElement("nav");
    nav.className = "tabbar";
    nav.setAttribute("aria-label", "Main");
    TABS.forEach(([key, target, label, icon]) => {
      const b = document.createElement("button");
      b.dataset.go = target;
      if (key === current) b.setAttribute("aria-current", "page");
      b.innerHTML = `<svg class="ico"><use href="#${icon}"/></svg><span>${label}</span>`;
      nav.appendChild(b);
    });
    s.appendChild(nav);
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
    // sit just above the bottom actions (dock, else tab bar) of the current screen
    const active = $(".screen.active");
    const anchor = active && ($(".dock", active) || $(".tabbar", active));
    const ph = $("#phone"), pr = ph.getBoundingClientRect();
    const k = pr.height / ph.offsetHeight || 1; // phone is CSS-scaled on desktop
    t.style.bottom = anchor ? (pr.bottom - anchor.getBoundingClientRect().top) / k + 12 + "px" : "";
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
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
      if (code.length && code.length < 6) return toast("Enter all 6 digits of the OTP");
      go(state.flow === "login" ? "home" : "personal");
    },
    book() {
      if (!state.slot) return toast("Choose a time first");
      const shortDate = state.date.replace(/\s\d{4}$/, "");
      bind("when", `${shortDate}, ${state.slot}`);
      bind("time", state.slot);
      go("booked");
    },
    "submit-reg"() {
      if (!$("#agree").classList.contains("checked")) return toast("Tick the box to accept the privacy policy");
      toast("Registration complete");
      go("home");
    },
    pay() {
      const picked = $('[data-radio-group="pay"] .checked');
      if (!picked) return toast("Choose how you want to pay");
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

  /* ---------- Agree checkbox ---------- */
  const agree = $("#agree");
  agree.addEventListener("click", () => {
    agree.classList.toggle("checked");
    agree.setAttribute("aria-checked", agree.classList.contains("checked"));
  });

  /* ---------- Departments: search filter ---------- */
  function filterDepts() {
    const q = $("#dept-search").value.trim().toLowerCase();
    let visible = 0;
    $$("#dept-grid .btn").forEach((b) => {
      const ok = !q || b.textContent.toLowerCase().includes(q) || ("dr. r. mehta".includes(q) && b.textContent.includes("Cardiology"));
      b.hidden = !ok;
      if (ok) visible++;
    });
    $("#dept-empty").hidden = visible > 0;
  }
  $("#dept-search").addEventListener("input", filterDepts);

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
  const bookBtn = $("#book-btn");
  slotBtns.forEach((b) =>
    b.addEventListener("click", () => {
      slotBtns.forEach((x) => x.classList.remove("selected"));
      b.classList.add("selected");
      state.slot = b.textContent.trim();
      bookBtn.textContent = `Book ${state.slot}`;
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
      // one dot per person ahead, then you
      $("#q-dots").innerHTML = "<i></i>".repeat(ahead) + '<i class="me"></i>';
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
    agree.setAttribute("aria-checked", "false");
    dateInput.value = "2026-12-11";
    $("#date-label").textContent = state.date = "11 December 2026";
    state.slot = null;
    bookBtn.textContent = "Choose a time";
    bind("when", "11 December, 3:30 PM");
    bind("time", "3:30 PM");
    bind("method", "UPI");
    filterDepts();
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
