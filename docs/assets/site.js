"use strict";

document.documentElement.classList.add("has-js");

function isPlainClick(event) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function motionEnabled() {
  return document.documentElement.dataset.motion === "on";
}

function bindMotionControl() {
  const button = document.querySelector(".motion-toggle");
  const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = window.matchMedia("(max-width: 960px), (pointer: coarse) and (max-height: 540px)");
  const key = "korea-prep-motion";
  let choice = null;
  function apply() {
    const useChoice = !mobile.matches && (choice === "on" || choice === "off");
    const enabled = useChoice ? choice === "on" : !preference.matches;
    document.documentElement.dataset.motion = enabled ? "on" : "off";
    button.hidden = mobile.matches;
    button.setAttribute("aria-pressed", String(enabled));
    button.title = enabled ? "暂停动效" : "开启动效";
    if (!enabled && document.getAnimations) {
      document.getAnimations().filter((effect) => effect.id === "site-interaction").forEach((effect) => effect.finish());
    }
  }
  function readChoice() {
    try { choice = localStorage.getItem(key); } catch { /* Use the current tab's setting. */ }
    apply();
  }
  readChoice();
  button.addEventListener("click", () => {
    choice = motionEnabled() ? "off" : "on";
    try { localStorage.setItem(key, choice); } catch { /* File previews can disable storage. */ }
    apply();
  });
  preference.addEventListener("change", apply);
  mobile.addEventListener("change", apply);
  window.addEventListener("storage", (event) => { if (event.key === key || event.key === null) readChoice(); });
  window.addEventListener("pageshow", (event) => { if (event.persisted) readChoice(); });
}

function bindEntrances() {
  if (!("IntersectionObserver" in window)) return;
  const surfaces = document.querySelectorAll([
    ".site-header", ".site-footer", ".topic-crumb", ".tile", ".topic-heading", ".topic-note",
    ".topic-actions", ".phase-list > li", ".week-sheet", ".semester-pair > article",
    ".topic-rows > section", ".facility-grid > figure", ".album-spread > a",
    ".fee-table-wrap", ".apply-steps > li", ".materials", ".faq-item"
  ].join(", "));
  const dock = document.querySelector(".mobile-dock");
  let observer;
  let bottomInset = -1;
  function reveal(entries, activeObserver) {
    if (document.hidden) return;
    let delay = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.style.setProperty("--entry-delay", delay + "ms");
      entry.target.classList.add("has-entered");
      activeObserver.unobserve(entry.target);
      delay = Math.min(delay + 75, 225);
    }
  }
  function watchVisiblePage(replay) {
    const inset = Math.ceil(dock.getBoundingClientRect().height);
    if (!replay && inset === bottomInset) return;
    bottomInset = inset;
    if (observer) observer.disconnect();
    if (document.hidden) return;
    observer = new IntersectionObserver(reveal, {rootMargin: "0px 0px -" + inset + "px 0px", threshold: .04});
    surfaces.forEach((surface) => {
      if (replay) surface.classList.remove("has-entered");
      if (!surface.classList.contains("has-entered")) observer.observe(surface);
    });
  }
  watchVisiblePage(true);
  document.addEventListener("visibilitychange", () => watchVisiblePage(true));
  window.addEventListener("pageshow", (event) => { if (event.persisted) watchVisiblePage(true); });
  if (window.ResizeObserver) new ResizeObserver(() => watchVisiblePage(false)).observe(dock);
}

function bindDock() {
  const dock = document.querySelector(".mobile-dock");
  const nav = dock.querySelector(".dock-main");
  const tabs = Array.from(nav.querySelectorAll("a"));
  const current = tabs.findIndex((tab) => tab.hasAttribute("aria-current"));
  const key = "korea-prep-dock-step";
  try {
    const step = sessionStorage.getItem(key);
    if (step) {
      sessionStorage.removeItem(key);
      const [from, to] = step.split(",").map(Number);
      if (tabs[from] && from !== current && to === current) {
        nav.style.setProperty("--dock-from", String(from));
        nav.classList.add("dock-arriving");
      }
    }
  } catch { /* Native links also work without storage. */ }
  nav.addEventListener("click", (event) => {
    if (!isPlainClick(event)) return;
    const index = tabs.indexOf(event.target.closest("a"));
    if (index < 0 || index === current) return;
    try { sessionStorage.setItem(key, [current, index].join(",")); } catch { /* Navigation proceeds. */ }
  });
}

function bindDisclosure(details) {
  const summary = details.querySelector("summary");
  let animation;
  let expanding;
  summary.addEventListener("click", (event) => {
    if (!motionEnabled() || !details.animate) return;
    event.preventDefault();
    const from = details.getBoundingClientRect().height;
    expanding = animation ? !expanding : !details.open;
    if (animation) animation.cancel();
    details.open = expanding;
    const to = details.getBoundingClientRect().height;
    details.open = true;
    details.style.overflow = "hidden";
    animation = details.animate([{height: from + "px"}, {height: to + "px"}],
      {duration: expanding ? 360 : 250, easing: "cubic-bezier(.22,.72,.26,1)"});
    animation.id = "site-interaction";
    animation.onfinish = () => {
      details.open = expanding;
      details.style.overflow = "";
      animation = null;
    };
  });
}

function keyboardIndex(key, current, length) {
  if (key === "Home") return 0;
  if (key === "End") return length - 1;
  if (key === "ArrowLeft") return (current - 1 + length) % length;
  if (key === "ArrowRight") return (current + 1) % length;
  return -1;
}

function bindWeek(sheet) {
  const tabs = Array.from(sheet.querySelectorAll("[data-day]"));
  const panels = Array.from(sheet.querySelectorAll("[data-day-panel]"));
  sheet.querySelector(".week-tabs").setAttribute("role", "tablist");
  tabs.forEach((tab) => tab.setAttribute("role", "tab"));
  panels.forEach((panel) => panel.setAttribute("role", "tabpanel"));
  function select(index, focus, updateUrl) {
    const previous = tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true");
    sheet.style.setProperty("--day-index", String(index));
    sheet.style.setProperty("--entry-x", index < previous ? "-18px" : "18px");
    tabs.forEach((tab, position) => {
      const active = position === index;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    panels.forEach((panel) => { panel.hidden = panel.dataset.dayPanel !== tabs[index].dataset.day; });
    if (updateUrl && location.hash !== tabs[index].hash) {
      history.pushState(null, "", tabs[index].hash);
    }
    if (focus) tabs[index].focus();
  }
  function readDay() {
    const index = tabs.findIndex((tab) => tab.hash === location.hash || "#" + tab.id === location.hash);
    select(index < 0 ? tabs.findIndex((tab) => tab.dataset.day === "fri") : index, false, false);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", (event) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      select(i, false, true);
    });
    tab.addEventListener("keydown", (event) => {
      const next = event.key === " " ? i : keyboardIndex(event.key, i, tabs.length);
      if (next < 0) return;
      event.preventDefault();
      select(next, true, true);
    });
  });
  sheet.classList.add("week-ready");
  readDay();
  window.addEventListener("hashchange", readDay);
}

function bindAlbum(album) {
  const dots = Array.from(album.querySelectorAll(".slide-dot"));
  const figures = Array.from(album.querySelectorAll(".hero-slide"));
  function select(index, focus) {
    figures.forEach((figure, i) => { figure.hidden = i !== index; });
    dots.forEach((dot, i) => { dot.setAttribute("aria-pressed", String(i === index)); });
    if (focus) dots[index].focus();
  }
  dots.forEach((dot, i) => {
    dot.addEventListener("click", () => select(i, false));
    dot.addEventListener("keydown", (event) => {
      const next = keyboardIndex(event.key, i, dots.length);
      if (next < 0) return;
      event.preventDefault();
      select(next, true);
    });
  });
  if (dots.length < 2) album.querySelector(".slide-dots").hidden = true;
}

function openPreviousLink() {
  const key = location.hash.slice(1);
  if (!key) return;
  const redirects = JSON.parse(document.body.dataset.previousLinks);
  if (Object.prototype.hasOwnProperty.call(redirects, key)) location.replace(redirects[key]);
}

async function copyNumber(button) {
  const value = button.dataset.copy;
  const status = button.closest(".dialog-inner, [data-contact-card]").querySelector(".copy-status");
  try {
    if (!navigator.clipboard || !window.isSecureContext) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(value);
    status.textContent = "招生电话已复制。";
  } catch {
    const input = document.createElement("textarea");
    input.value = value;
    input.readOnly = true;
    input.style.cssText = "position:fixed;left:0;top:0;opacity:0;";
    button.parentElement.append(input);
    let copied = false;
    try {
      input.select();
      copied = document.execCommand("copy");
    } catch { /* Manual selection remains available on the phone link. */ }
    input.remove();
    button.focus();
    status.textContent = copied ? "招生电话已复制。" : "可长按或选中上方电话号码复制。";
  }
}

function bindDialogs() {
  const contact = document.getElementById("contact-dialog");
  const viewer = document.getElementById("photo-dialog");
  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", () => copyNumber(button));
  });
  if (typeof contact.showModal !== "function") return;
  document.querySelectorAll("dialog").forEach((dialog) => {
    dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
  document.querySelectorAll("[data-open-contact]").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      contact.querySelector(".copy-status").textContent = "";
      contact.showModal();
    });
  });
  const photos = Array.from(document.querySelectorAll("[data-photo]"));
  const enlarged = viewer.querySelector("#large-photo");
  const caption = viewer.querySelector("#photo-caption");
  const prev = viewer.querySelector("[data-photo-prev]");
  const next = viewer.querySelector("[data-photo-next]");
  let group = [];
  let index = 0;
  function display(change) {
    index = (index + change + group.length) % group.length;
    const source = group[index];
    enlarged.src = source.href;
    enlarged.alt = source.querySelector("img").alt;
    const label = document.createElement("span");
    label.textContent = source.dataset.caption + (group.length > 1 ? "　" + (index + 1) + " / " + group.length : "");
    caption.replaceChildren(label);
    prev.hidden = next.hidden = group.length < 2;
  }
  photos.forEach((link) => {
    link.addEventListener("click", (event) => {
      if (!isPlainClick(event)) return;
      event.preventDefault();
      group = photos.filter((photo) => photo.dataset.photoGroup === link.dataset.photoGroup);
      index = group.indexOf(link);
      display(0);
      viewer.showModal();
    });
  });
  prev.addEventListener("click", () => display(-1));
  next.addEventListener("click", () => display(1));
  viewer.addEventListener("keydown", (event) => {
    if (!group.length || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    display(event.key === "ArrowLeft" ? -1 : 1);
  });
}

openPreviousLink();
window.addEventListener("hashchange", openPreviousLink);
bindMotionControl();
bindDock();
document.querySelectorAll(".faq-item, .materials").forEach(bindDisclosure);
document.querySelectorAll("[data-week]").forEach(bindWeek);
document.querySelectorAll("[data-carousel]").forEach(bindAlbum);
bindDialogs();
bindEntrances();
