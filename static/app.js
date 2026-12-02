/* Cadorath Home concept: jump box, directory filters, profile. Data comes from data.js (window.CAD). */
/* Phone menu: the links work without JS (:target); with JS it toggles .is-open so Escape closes it and focus moves in and back out. */
(function () {
  const side = document.getElementById("sidebar"), opener = document.querySelector("[data-sheet-open]");
  if (!side || !opener) return;
  const first = () => side.querySelector(".nav-item[aria-current]") || side.querySelector(".nav-item");
  const open = () => { side.classList.add("is-open"); opener.setAttribute("aria-expanded", "true"); first().focus(); };
  const close = () => { if (!side.classList.contains("is-open")) return; side.classList.remove("is-open"); opener.setAttribute("aria-expanded", "false"); opener.focus(); };
  opener.setAttribute("aria-expanded", "false"); opener.setAttribute("aria-controls", "sidebar");
  opener.addEventListener("click", ev => { ev.preventDefault(); open(); });
  document.querySelectorAll("[data-sheet-close]").forEach(a => a.addEventListener("click", ev => { ev.preventDefault(); close(); }));
  document.addEventListener("keydown", ev => { if (ev.key === "Escape") close(); });
})();

(function () {
  const CAD = window.CAD;
  if (!CAD) return;
  // every URL is built from the site root this script lives under, so the site works under any sub-path
  const ROOT = new URL("../", document.currentScript.src).href;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const initials = n => { const p = n.split(" "); return (p[0][0] + p[p.length - 1][0]).toUpperCase(); };
  const P = CAD.people.map(a => ({ id: a[0], name: a[1], title: a[2], dept: a[3], loc: a[4], mgr: a[5], start: a[6], bday: a[7], shift: a[8], real: !!a[9], src: a[10] }));
  const byId = new Map(P.map(p => [p.id, p]));
  const dept = i => CAD.depts[i];
  const loc = i => (i >= 0 ? CAD.locs[i] : null);
  const portrait = (p, size = "sm") => `<span class="portrait portrait-${size}" aria-hidden="true">${esc(initials(p.name))}</span>`;
  const purl = p => `${ROOT}profile.html?id=${p.id}`;
  const durl = d => `${ROOT}departments/${d[0]}.html`;
  const lurl = l => `${ROOT}locations/${l[0]}.html`;
  const personRow = (p, meta) => `<li><a class="row" href="${purl(p)}">${portrait(p)}<span class="row-main"><span class="row-title">${esc(p.name)}</span><span class="row-meta">${esc(meta || p.title)}</span></span><span class="row-trail"></span></a></li>`;

  /* ---------- jump box: people, departments, locations; "/" focuses it ---------- */
  const jump = $("#jump"), list = $("#jump-list");
  const index = [
    ...CAD.depts.map(d => ({ l: d[1], s: "Department", u: durl(d) })),
    ...CAD.locs.map(l => ({ l: l[1], s: `Location, ${l[2]}`, u: lurl(l) })),
    ...P.map(p => ({ l: p.name, s: p.title, u: purl(p) })),
  ].map(x => ({ ...x, k: (x.l + " " + x.s).toLowerCase() }));
  let hits = [], sel = 0;
  const draw = () => {
    list.innerHTML = hits.length ? hits.map((h, i) => `<a class="jump-item" role="option" id="j${i}" aria-selected="${i === sel}" href="${h.u}"><span class="jl">${esc(h.l)}</span><span class="js">${esc(h.s)}</span></a>`).join("")
      : `<p class="jump-empty">No person, department or location matches.</p>`;
    list.hidden = false; jump.setAttribute("aria-expanded", "true");
    if (hits.length) jump.setAttribute("aria-activedescendant", "j" + sel);
  };
  const close = () => { list.hidden = true; jump.setAttribute("aria-expanded", "false"); jump.removeAttribute("aria-activedescendant"); };
  jump.addEventListener("input", () => {
    const q = jump.value.trim().toLowerCase();
    if (!q) return close();
    const words = q.split(/\s+/);
    // ponytail: linear scan of ~330 entries per keystroke is instant
    hits = index.filter(x => words.every(w => x.k.includes(w))).sort((a, b) => (b.l.toLowerCase().startsWith(q) - a.l.toLowerCase().startsWith(q))).slice(0, 8);
    sel = 0; draw();
  });
  jump.addEventListener("keydown", ev => {
    if (list.hidden) return;
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); sel = (sel + (ev.key === "ArrowDown" ? 1 : hits.length - 1)) % Math.max(hits.length, 1); draw(); }
    else if (ev.key === "Enter" && hits[sel]) { ev.preventDefault(); location.href = hits[sel].u; }
    else if (ev.key === "Escape") { close(); }
  });
  document.addEventListener("click", ev => { if (!ev.target.closest(".jump")) close(); });
  document.addEventListener("keydown", ev => {
    if (ev.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { ev.preventDefault(); jump.focus(); }
  });

  /* ---------- directory: search, department and location filters, 50 per page ---------- */
  const dir = $("#dir-list");
  if (dir) {
    const q = $("#dir-q"), dSel = $("#dir-dept"), lSel = $("#dir-loc"), count = $("#dir-count"), prev = $("#dir-prev"), next = $("#dir-next");
    const params = new URLSearchParams(location.search);
    q.value = params.get("q") || ""; dSel.value = params.get("dept") || ""; lSel.value = params.get("loc") || "";
    const dIx = slug => CAD.depts.findIndex(d => d[0] === slug);
    const lIx = id => CAD.locs.findIndex(l => l[0] === id);
    const sorted = [...P].sort((a, b) => (b.real - a.real) || a.name.localeCompare(b.name));
    let pageNo = 0;
    const render = () => {
      const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const di = dSel.value ? dIx(dSel.value) : null, li = lSel.value ? lIx(lSel.value) : null;
      const rows = sorted.filter(p => (di === null || p.dept === di) && (li === null || p.loc === li) &&
        words.every(w => (p.name + " " + p.title).toLowerCase().includes(w)));
      const pages = Math.max(1, Math.ceil(rows.length / 50));
      pageNo = Math.min(pageNo, pages - 1);
      const from = pageNo * 50;
      dir.innerHTML = rows.slice(from, from + 50).map(p => {
        const l = loc(p.loc);
        return `<li><a class="row people-row" href="${purl(p)}">${portrait(p)}<span class="row-main"><span class="row-title">${esc(p.name)}</span><span class="row-meta">${esc(p.title)}</span></span>` +
          `<span class="col">${esc(dept(p.dept)[1])}</span><span class="row-trail">${l ? esc(l[3]) : ""}</span></a></li>`;
      }).join("");
      $("#dir-empty").hidden = rows.length > 0;
      count.textContent = rows.length ? `Showing ${from + 1} to ${Math.min(from + 50, rows.length)} of ${rows.length}` : "No matches";
      prev.disabled = pageNo === 0; next.disabled = pageNo >= pages - 1;
      const u = new URLSearchParams();
      if (q.value) u.set("q", q.value); if (dSel.value) u.set("dept", dSel.value); if (lSel.value) u.set("loc", lSel.value);
      history.replaceState(null, "", u.toString() ? "?" + u : location.pathname);
    };
    [q, dSel, lSel].forEach(el => el.addEventListener(el === q ? "input" : "change", () => { pageNo = 0; render(); }));
    prev.addEventListener("click", () => { pageNo--; render(); });
    next.addEventListener("click", () => { pageNo++; render(); });
    render();
  }

  /* ---------- profile ---------- */
  const prof = $("#profile");
  if (prof) {
    const p = byId.get(Number(new URLSearchParams(location.search).get("id"))) || byId.get(CAD.viewer);
    const l = loc(p.loc), d = dept(p.dept), x = CAD.extra[p.id] || {};
    const first = p.name.split(" ")[0];
    const mgr = byId.get(p.mgr);
    const reports = P.filter(r => r.mgr === p.id);
    const mates = P.filter(r => r.dept === p.dept && r.loc === p.loc && r.id !== p.id && !r.real).slice(0, 8);
    document.title = `${p.name} · Cadorath Home`;
    const today = new Date(CAD.today + "T12:00");
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const tenure = start => { const y = (today - new Date(start + "T12:00")) / 3.156e10; return y < 1 ? "Joined this year" : `${Math.floor(y)} year${y >= 2 ? "s" : ""} at Cadorath`; };
    const section = (id, title, body) => `<section class="section" aria-labelledby="h-${id}"><div class="section-head"><h2 class="section-title" id="h-${id}">${title}</h2></div>${body}</section>`;
    const email = p.name.toLowerCase().replace(/[^a-z ]/g, "").replace(" ", ".") + "@cadorath.example";
    const src = CAD.src[p.src];
    const main = p.real
      ? section("about", "About", `<p class="prose about-real">${esc(p.name)} is named with this title in a public or first-hand source. This concept shows name and title only for real people.</p>
          <p class="source more">${src[1] ? `<a href="${esc(src[1])}" rel="noopener">${esc(src[0])}</a>` : esc(src[0])}</p>`)
      : (x.ask ? section("ask", `Ask ${esc(first)} about`, `<ul class="tags profile-block">${x.ask.map(a => `<li><span class="tag">${esc(a)}</span></li>`).join("")}</ul>`) : "") +
        (x.how ? section("how", `How ${esc(first)} works`, `<div class="prose profile-block"><p>${esc(x.how)}</p></div>`) : "") +
        (x.bio ? section("bio", "About", `<div class="prose profile-block"><p>${esc(x.bio)}</p></div>`) : "") +
        (mates.length ? section("mates", `Also in ${esc(d[1])} here`, `<ul class="rows">${mates.map(r => personRow(r, r.title + (r.shift && r.shift !== "Days" && r.shift !== "Office" ? ", " + r.shift : ""))).join("")}</ul>`) : "") +
        (!x.ask && !x.how && !mates.length ? section("about", "About", `<div class="empty"><p>${esc(first)} hasn't added anything about how they work yet.</p></div>`) : "");
    const details = p.real ? "" : `<dl class="facts"><dt>Email</dt><dd>${esc(email)}</dd><dt>Phone</dt><dd class="num">ext. ${2000 + p.id}</dd>
        ${p.shift ? `<dt>Shift</dt><dd>${esc(p.shift)}</dd>` : ""}
        <dt>Joined</dt><dd>${months[+p.start.slice(5, 7) - 1]} ${p.start.slice(0, 4)}<br><span class="muted">${tenure(p.start)}</span></dd>
        <dt>Birthday</dt><dd>${months[+p.bday.slice(0, 2) - 1]} ${+p.bday.slice(3)}</dd></dl>`;
    const repHtml = reports.length ? `<p class="label profile-label">Reports <span class="num">${reports.length}</span></p>
        <ul class="rows">${reports.slice(0, 10).map(r => personRow(r)).join("")}</ul>${reports.length > 10 ? `<p class="hint more">and ${reports.length - 10} more</p>` : ""}` : "";
    const mgrHtml = mgr ? `<p class="label profile-label">Manager</p><ul class="rows">${personRow(mgr)}</ul>` : "";
    const orgEmpty = p.real ? "Reporting lines for named leaders are not shown." : "Reports to the department lead.";
    prof.innerHTML = `<a class="back" href="${ROOT}people.html">&lsaquo; People</a>
      <header class="profile-head"><div class="profile-photo">${portrait(p, "xl")}</div><div class="profile-id">
        <h1 class="profile-name">${esc(p.name)}</h1><p class="profile-role">${esc(p.title)}<span class="sep"></span><a href="${durl(d)}">${esc(d[1])}</a></p>
        ${l ? `<ul class="profile-now" aria-label="Where"><li><a href="${lurl(l)}">${esc(l[1])}</a></li></ul>` : ""}
        ${p.real ? "" : `<div class="profile-actions"><a class="btn btn-primary" href="mailto:${esc(email)}">Email ${esc(first)}</a></div>`}
      </div></header>
      <div class="two-col"><div class="mainc">${main}</div><aside class="side" aria-label="Details">
        ${details ? section("details", "Details", details) : ""}
        ${section("org", "Reporting", (mgrHtml + repHtml) || `<div class="empty"><p>${orgEmpty}</p></div>`)}
      </aside></div>`;
  }
})();
