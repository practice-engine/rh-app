/* Clinical Data: one screen for the whole service line hierarchy.

   Replaces the three near-identical rail-and-panel tabs. A service line is
   picked on the left; its procedure groups and appointment types show as two
   panels on the right. Editing a group's codes opens a drawer rather than
   expanding the page, so the screen never grows a second scroll region.

   Everything shown is the minimum needed to act: a name, a count, and a
   warning only when something is actually wrong. */
(function () {
  "use strict";

  var D = window.CD;
  if (!D) return;

  var host = document.querySelector(".ss-shell");
  if (!host) return;

  var state = {
    specialty: D.DATA.serviceLines[0].specialty,
    line: null,
    drawer: null,        // { kind: "codes"|"appt", id }
    picker: null,        // "group" | "appt"
    pickerQ: "",
    modal: null,         // { mode: "add-line"|"rename-line" }
    codeQ: "",
  };

  function plural(n, word) {
    return n + " " + word + (n === 1 ? "" : "s");
  }

  function lines() {
    return D.DATA.serviceLines.filter(function (sl) {
      return sl.specialty === state.specialty;
    });
  }

  function current() {
    var list = lines();
    if (!list.length) return null;
    var found = list.filter(function (sl) { return sl.id === state.line; })[0];
    return found || list[0];
  }

  /* ------------------------------------------------------------- header */

  function header() {
    return (
      '<div class="cl-head">' +
      "<div><h2>Clinical Data</h2>" +
      "<p>Set up which patients get reminded to come back, and which appointments " +
      "count as them coming back.</p></div>" +
      '<div class="cl-head-right">' +
      '<label for="cl-spec">Specialty</label>' +
      '<select id="cl-spec">' + D.specialtyOptions(state.specialty) + "</select>" +
      "</div></div>"
    );
  }

  /* --------------------------------------------------------------- rail */

  /* Name and two counts. No sentences, no summaries. */
  function rail() {
    var list = lines();
    var sel = current();
    return (
      '<aside class="cl-rail">' +
      '<div class="cl-rail-head">Service lines</div>' +
      (list.length
        ? list.map(function (sl) {
            var issues = D.gaps ? lineIssues(sl) : [];
            return (
              '<div class="cl-line' + (sel && sl.id === sel.id ? " is-active" : "") +
              (sl.active ? "" : " is-off") + '">' +
              '<button type="button" class="cl-line-main" data-line="' + sl.id + '">' +
              '<span class="cl-line-name">' + D.esc(sl.name) + "</span>" +
              '<span class="cl-line-meta">' +
              plural(D.groupsOfLine(sl.id).length, "reminder") + " &middot; " +
              plural(D.apptsOfLine(sl.id).length, "appointment") + "</span>" +
              "</button>" +
              (issues.length
                ? '<span class="cl-flag" title="' + D.esc(issues.join("; ")) + '">' +
                  issues.length + "</span>"
                : "") +
              "</div>"
            );
          }).join("")
        : '<p class="cl-empty">No service lines in this specialty.</p>') +
      '<button type="button" class="cl-add-line" data-add-line>+ Add service line</button>' +
      "</aside>"
    );
  }

  /* What is actually wrong, said in plain words: what will happen to a real
     patient, not what rule the configuration breaks. */
  function lineIssues(sl) {
    var out = [];
    var groups = D.groupsOfLine(sl.id);
    if (!groups.length) {
      out.push("Nothing is set up here yet, so no patients will be reminded.");
    }
    groups.forEach(function (g) {
      if (!D.activeCodes(sl.id, g.id).length) {
        out.push("Every treatment is switched off under " + g.name +
                 ", so nobody will be reminded about it.");
        return;
      }
      var booked = D.apptsOfLine(sl.id).some(function (a) {
        return a.groups.indexOf(g.id) !== -1;
      });
      if (!booked) {
        out.push("Reminders about " + g.name +
                 " will not stop when a patient books. Add an appointment below.");
      }
    });
    return out;
  }

  /* ------------------------------------------------------------- detail */

  function detail() {
    var sl = current();
    if (!sl) {
      return '<section class="cl-main"><p class="cl-empty">' +
             "Add a service line to get started.</p></section>";
    }

    var issues = lineIssues(sl);

    return (
      '<section class="cl-main">' +

      // Title row: name, state, and the two actions that belong to the line.
      '<div class="cl-title">' +
      "<div><h3>" + D.esc(sl.name) + "</h3>" +
      '<span class="cl-sub">' + D.esc(sl.specialty) +
      (sl.active ? "" : ' &middot; <span class="cl-off">inactive</span>') + "</span></div>" +
      '<div class="cl-title-acts">' +
      '<button type="button" class="cl-icon" data-rename-line title="Rename">&#9998;</button>' +
      '<button type="button" class="cl-icon danger" data-del-line title="Delete">&#128465;</button>' +
      "</div></div>" +

      (issues.length ? issueBox(issues) : "") +

      panelGroups(sl) +
      panelAppts(sl) +

      "</section>"
    );
  }

  function issueBox(issues) {
    return (
      '<div class="cl-issues">' +
      '<span class="cl-issues-icon">!</span>' +
      "<div>" + issues.map(function (t) {
        return "<span>" + D.esc(t) + "</span>";
      }).join("") + "</div></div>"
    );
  }

  /* ------------------------------------------------------ groups panel */

  function panelGroups(sl) {
    var groups = D.groupsOfLine(sl.id);

    return (
      '<div class="cl-panel">' +
      '<div class="cl-panel-head">' +
      "<h4>Remind patients about</h4>" +
      '<button type="button" class="cl-link-btn" data-pick-group>+ Add</button>' +
      "</div>" +
      (groups.length
        ? '<ul class="cl-list">' +
          groups.map(function (g) {
            var active = D.activeCodes(sl.id, g.id).length;
            var total = g.codes.length;
            var off = total - active;
            var booked = D.apptsOfLine(sl.id).some(function (a) {
              return a.groups.indexOf(g.id) !== -1;
            });
            return (
              '<li class="cl-row">' +
              '<button type="button" class="cl-row-main" data-codes="' + g.id + '">' +
              '<span class="cl-row-name">' + D.esc(g.name) + "</span>" +
              '<span class="cl-badges">' +
              (active === 0
                ? '<span class="cl-badge warn">all switched off</span>'
                : '<span class="cl-badge">' + plural(active, "treatment") + "</span>") +
              (off ? '<span class="cl-badge mute">' + off + " switched off</span>" : "") +
              (booked
                ? ""
                : '<span class="cl-badge warn" title="No appointment here stops these ' +
                  "reminders\">reminders never stop</span>") +
              "</span>" +
              '<span class="cl-chev"></span>' +
              "</button>" +
              '<button type="button" class="cl-icon danger" data-unlink-group="' + g.id +
              '" title="Unlink from this service line">&#10005;</button>' +
              "</li>"
            );
          }).join("") +
          "</ul>"
        : '<p class="cl-empty">Nothing added yet, so no patients will be reminded.</p>') +
      "</div>"
    );
  }

  /* ------------------------------------------------- appointment panel */

  function panelAppts(sl) {
    var appts = D.apptsOfLine(sl.id);
    var groups = D.groupsOfLine(sl.id);

    return (
      '<div class="cl-panel">' +
      '<div class="cl-panel-head">' +
      "<h4>Stop reminding when they book</h4>" +
      '<button type="button" class="cl-link-btn" data-pick-appt>+ Add</button>' +
      "</div>" +
      (appts.length
        ? '<ul class="cl-list">' +
          appts.map(function (a) {
            // Only the groups shared with this line matter here.
            var hit = a.groups.filter(function (gid) {
              return groups.some(function (g) { return g.id === gid; });
            });
            return (
              '<li class="cl-row">' +
              '<button type="button" class="cl-row-main" data-appt="' + a.id + '">' +
              '<span class="cl-row-name">' + D.esc(a.name) + "</span>" +
              '<span class="cl-badges">' +
              (hit.length
                ? hit.map(function (gid) {
                    var g = D.groupById(gid);
                    return '<span class="cl-badge">' + D.esc(g ? g.name : gid) + "</span>";
                  }).join("")
                : '<span class="cl-badge warn">does not stop any reminders</span>') +
              "</span>" +
              '<span class="cl-chev"></span>' +
              "</button>" +
              '<button type="button" class="cl-icon danger" data-unlink-appt="' + a.id +
              '" title="Unlink from this service line">&#10005;</button>' +
              "</li>"
            );
          }).join("") +
          "</ul>"
        : '<p class="cl-empty">Nothing added yet, so reminders will keep going out ' +
          "even after a patient books.</p>") +
      "</div>"
    );
  }

  /* ------------------------------------------------------------- drawer */

  function drawer() {
    if (!state.drawer) return "";
    var sl = current();
    if (!sl) return "";
    return state.drawer.kind === "codes" ? drawerCodes(sl) : drawerAppt(sl);
  }

  function shell(title, sub, body, foot) {
    return (
      '<div class="cl-scrim" data-close-drawer></div>' +
      '<aside class="cl-drawer">' +
      '<div class="cl-drawer-head">' +
      "<div><h4>" + title + "</h4>" +
      (sub ? '<span class="cl-sub">' + sub + "</span>" : "") + "</div>" +
      '<button type="button" class="cl-icon" data-close-drawer title="Close">&#10005;</button>' +
      "</div>" +
      '<div class="cl-drawer-body">' + body + "</div>" +
      (foot ? '<div class="cl-drawer-foot">' + foot + "</div>" : "") +
      "</aside>"
    );
  }

  /* Codes for one group, in the context of one service line. Ticking is a
     per-line exclusion; the interval belongs to the master. */
  function drawerCodes(sl) {
    var g = D.groupById(state.drawer.id);
    if (!g) return "";
    var shared = D.linesUsingGroup(g.id).filter(function (x) { return x.id !== sl.id; });
    var q = state.codeQ.toLowerCase();
    var codes = g.codes.filter(function (c) {
      if (!q) return true;
      return c[0].toLowerCase().indexOf(q) !== -1 || c[1].toLowerCase().indexOf(q) !== -1;
    });

    var body =
      '<p class="cl-hint">Tick the treatments patients should be reminded about in ' +
      D.esc(sl.name) + ". Unticking one only affects this service line, not the others " +
      "that use " + D.esc(g.name) + ".</p>" +
      (g.codes.length > 6
        ? '<input class="cl-search" id="cl-codeq" type="text" placeholder="Search codes" value="' +
          D.esc(state.codeQ) + '" autocomplete="off" />'
        : "") +
      (codes.length
        ? '<ul class="cl-codes">' +
          codes.map(function (c) {
            var on = !D.codeExcluded(sl.id, g.id, c[0]);
            var m = D.DATA.intervals[c[0]];
            return (
              '<li class="cl-code' + (on ? "" : " is-off") + '">' +
              '<label class="cl-code-tick">' +
              '<input type="checkbox" data-code="' + c[0] + '"' + (on ? " checked" : "") + " />" +
              '<span class="cl-box"></span></label>' +
              '<span class="cl-code-desc">' + D.esc(c[1]) +
              ' <span class="cl-code-id">' + D.esc(c[0]) + "</span></span>" +
              '<span class="cl-code-int">' +
              (m ? "remind after " + D.monthsLabel(m).toLowerCase() : "no reminder") +
              "</span>" +
              "</li>"
            );
          }).join("") +
          "</ul>"
        : '<p class="cl-empty">No codes match.</p>');

    var foot =
      '<a class="cl-ghost-link" href="procedure-groups.html">' +
      "Change treatments or timings &#8250;</a>" +
      (shared.length
        ? '<span class="cl-shared">Also used by ' + shared.length + " other service line" +
          (shared.length === 1 ? "" : "s") + "</span>"
        : "");

    return shell(D.esc(g.name),
                 D.activeCodes(sl.id, g.id).length + " of " + g.codes.length +
                 " treatments switched on",
                 body, foot);
  }

  /* Which reminders this appointment stops. Shared across every service
     line that uses the type, so the drawer warns about that. */
  function drawerAppt(sl) {
    var a = D.apptById(state.drawer.id);
    if (!a) return "";
    var inLine = D.groupsOfLine(sl.id);

    var body =
      '<p class="cl-hint">When a patient books a ' + D.esc(a.name) +
      " appointment, stop reminding them about the ticked items. " +
      "This applies everywhere this appointment type is used, not just in " +
      D.esc(sl.name) + ".</p>" +
      '<ul class="cl-codes">' +
      D.DATA.procedureGroups.map(function (g) {
        var on = a.groups.indexOf(g.id) !== -1;
        var here = inLine.some(function (x) { return x.id === g.id; });
        return (
          '<li class="cl-code' + (on ? "" : " is-off") + '">' +
          '<label class="cl-code-tick">' +
          '<input type="checkbox" data-map="' + g.id + '"' + (on ? " checked" : "") + " />" +
          '<span class="cl-box"></span></label>' +
          '<span class="cl-code-desc">' + D.esc(g.name) + "</span>" +
          (here ? '<span class="cl-badge">used here</span>' : "") +
          "</li>"
        );
      }).join("") +
      "</ul>";

    return shell(D.esc(a.name) + ' <span class="ss-pms">PMS</span>',
                 a.groups.length
                   ? "Stops " + plural(a.groups.length, "reminder")
                   : "Does not stop any reminders",
                 body, "");
  }

  /* ------------------------------------------------------------- picker */

  /* Linking is a short list, so it is a popover over the panel rather than
     a second full screen. */
  function picker() {
    if (!state.picker) return "";
    var sl = current();
    if (!sl) return "";
    var isGroup = state.picker === "group";
    var q = state.pickerQ.toLowerCase();

    var pool = (isGroup ? D.DATA.procedureGroups : D.DATA.appointmentTypes).filter(function (x) {
      var linked = isGroup ? sl.groups.indexOf(x.id) !== -1 : sl.appts.indexOf(x.id) !== -1;
      if (linked) return false;
      if (!q) return true;
      return x.name.toLowerCase().indexOf(q) !== -1;
    });

    return (
      '<div class="cl-scrim" data-close-picker></div>' +
      '<div class="cl-pop">' +
      '<div class="cl-pop-head">' +
      "<h4>" + (isGroup
        ? "What should patients be reminded about?"
        : "Which appointment stops the reminders?") + "</h4>" +
      '<button type="button" class="cl-icon" data-close-picker>&#10005;</button></div>' +
      '<input class="cl-search" id="cl-pickq" type="text" placeholder="Search" value="' +
      D.esc(state.pickerQ) + '" autocomplete="off" />' +
      (pool.length
        ? '<ul class="cl-pop-list">' +
          pool.map(function (x) {
            var n = isGroup ? x.codes.length : x.groups.length;
            return (
              '<li><button type="button" data-link="' + x.id + '">' +
              "<span>" + D.esc(x.name) + "</span>" +
              '<span class="cl-badge mute">' +
              (isGroup
                ? plural(n, "treatment")
                : n ? "stops " + plural(n, "reminder") : "stops nothing") +
              "</span></button></li>"
            );
          }).join("") +
          "</ul>"
        : '<p class="cl-empty">Nothing left to link.</p>') +
      "</div>"
    );
  }

  /* -------------------------------------------------------------- modal */

  function modal() {
    if (!state.modal) return "";
    var sl = state.modal.mode === "rename-line" ? current() : null;
    return (
      '<div class="ss-modal-back">' +
      '<div class="ss-modal">' +
      '<div class="ss-modal-head"><h3>' +
      (sl ? "Rename Service Line" : "Add New Service Line") + "</h3>" +
      '<button type="button" class="ss-close" data-close-modal>&#10005;</button></div>' +
      '<div class="ss-modal-body">' +
      '<div class="ss-field"><label>Service Line Name</label>' +
      '<input type="text" id="cl-name" placeholder="Enter name" value="' +
      (sl ? D.esc(sl.name) : "") + '" /></div></div>' +
      '<div class="ss-modal-foot">' +
      '<button type="button" class="ss-btn ghost" data-close-modal>Cancel</button>' +
      '<button type="button" class="ss-btn" data-save-line>' +
      (sl ? "Save" : "Add Service Line") + "</button>" +
      "</div></div></div>"
    );
  }

  /* ------------------------------------------------------------- render */

  function render() {
    host.innerHTML =
      header() +
      '<div class="cl-split">' + rail() + detail() + "</div>" +
      drawer() + picker() + modal();
    wire();
    positionOverlays();
    focusFirst();
  }

  /* The drawer and scrim start below the topbar, which has no fixed height,
     so measure it rather than hard-coding a value. */
  function positionOverlays() {
    if (!state.drawer && !state.picker) return;
    var bar = document.querySelector(".topbar");
    var top = bar ? Math.round(bar.getBoundingClientRect().bottom) : 0;
    document.documentElement.style.setProperty("--cl-top", top + "px");
  }

  function focusFirst() {
    var sel = state.modal ? "#cl-name" : state.picker ? "#cl-pickq" : null;
    if (!sel) return;
    var el = host.querySelector(sel);
    if (!el) return;
    el.focus();
    if (el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length);
  }

  function on(sel, ev, fn) {
    host.querySelectorAll(sel).forEach(function (el) {
      el.addEventListener(ev, fn.bind(null, el));
    });
  }

  function wire() {
    host.querySelector("#cl-spec").addEventListener("change", function (e) {
      state.specialty = e.target.value;
      state.line = null;
      closeAll();
      render();
    });

    on("[data-line]", "click", function (el) {
      state.line = el.getAttribute("data-line");
      closeAll();
      render();
    });

    on("[data-codes]", "click", function (el) {
      state.drawer = { kind: "codes", id: el.getAttribute("data-codes") };
      state.codeQ = "";
      render();
    });

    on("[data-appt]", "click", function (el) {
      state.drawer = { kind: "appt", id: el.getAttribute("data-appt") };
      render();
    });

    on("[data-close-drawer]", "click", function () {
      state.drawer = null;
      render();
    });

    var cq = host.querySelector("#cl-codeq");
    if (cq) cq.addEventListener("input", function () {
      state.codeQ = cq.value;
      render();
      var f = host.querySelector("#cl-codeq");
      if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
    });

    on("[data-code]", "change", function (el) {
      var sl = current();
      if (!sl) return;
      D.setCodeExcluded(sl.id, state.drawer.id, el.getAttribute("data-code"), !el.checked);
      render();
    });

    on("[data-map]", "change", function (el) {
      var a = D.apptById(state.drawer.id);
      if (!a) return;
      var gid = el.getAttribute("data-map");
      var i = a.groups.indexOf(gid);
      if (el.checked && i === -1) a.groups.push(gid);
      if (!el.checked && i !== -1) a.groups.splice(i, 1);
      render();
    });

    /* ------------------------------------------------------- link/unlink */

    var pg = host.querySelector("[data-pick-group]");
    if (pg) pg.addEventListener("click", function () {
      state.picker = "group";
      state.pickerQ = "";
      render();
    });
    var pa = host.querySelector("[data-pick-appt]");
    if (pa) pa.addEventListener("click", function () {
      state.picker = "appt";
      state.pickerQ = "";
      render();
    });
    on("[data-close-picker]", "click", function () {
      state.picker = null;
      render();
    });

    var pq = host.querySelector("#cl-pickq");
    if (pq) pq.addEventListener("input", function () {
      state.pickerQ = pq.value;
      render();
    });

    on("[data-link]", "click", function (el) {
      var sl = current();
      if (!sl) return;
      var id = el.getAttribute("data-link");
      var arr = state.picker === "group" ? sl.groups : sl.appts;
      if (arr.indexOf(id) === -1) arr.push(id);
      state.picker = null;
      render();
    });

    on("[data-unlink-group]", "click", function (el) {
      var sl = current();
      if (!sl) return;
      var id = el.getAttribute("data-unlink-group");
      sl.groups = sl.groups.filter(function (x) { return x !== id; });
      delete sl.exCodes[id];
      render();
    });

    on("[data-unlink-appt]", "click", function (el) {
      var sl = current();
      if (!sl) return;
      var id = el.getAttribute("data-unlink-appt");
      sl.appts = sl.appts.filter(function (x) { return x !== id; });
      render();
    });

    /* --------------------------------------------------- line add/edit */

    var al = host.querySelector("[data-add-line]");
    if (al) al.addEventListener("click", function () {
      state.modal = { mode: "add-line" };
      render();
    });
    var rl = host.querySelector("[data-rename-line]");
    if (rl) rl.addEventListener("click", function () {
      state.modal = { mode: "rename-line" };
      render();
    });
    on("[data-close-modal]", "click", function () {
      state.modal = null;
      render();
    });

    var sv = host.querySelector("[data-save-line]");
    if (sv) sv.addEventListener("click", function () {
      var f = host.querySelector("#cl-name");
      var name = f && f.value.trim();
      if (name) {
        if (state.modal.mode === "rename-line") {
          var sl = current();
          if (sl) sl.name = name;
        } else {
          var id = "sl-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          D.DATA.serviceLines.push({
            id: id, name: name, specialty: state.specialty, active: true,
            groups: [], appts: [], exCodes: {},
          });
          state.line = id;
        }
      }
      state.modal = null;
      render();
    });

    var dl = host.querySelector("[data-del-line]");
    if (dl) dl.addEventListener("click", function () {
      var sl = current();
      if (!sl) return;
      if (!window.confirm('Delete the "' + sl.name + '" service line?\n\n' +
          "Patients will stop being reminded through it. Nothing else is deleted, " +
          "and other service lines are not affected.")) return;
      D.DATA.serviceLines = D.DATA.serviceLines.filter(function (x) { return x.id !== sl.id; });
      state.line = null;
      closeAll();
      render();
    });

    document.addEventListener("keydown", onEsc);
  }

  function closeAll() {
    state.drawer = null;
    state.picker = null;
    state.modal = null;
  }

  function onEsc(e) {
    if (e.key !== "Escape") return;
    if (!state.drawer && !state.picker && !state.modal) return;
    closeAll();
    render();
  }

  render();
})();
