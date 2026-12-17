/* Procedure Groups screen.

   Layout follows the Diagnosis Groups tab: a search and specialty filter
   across the top, a rail of groups collapsed under their specialty, and a
   code table on the right.

   Patient-friendly descriptions are per CPT code and edited in a side drawer,
   so the table stays scannable. They belong to the code, not the group, so a
   code filed into several groups shows the same wording in each. */
(function () {
  "use strict";

  var D = window.CD;
  if (!D) return;

  var host;
  var state = {
    q: "",
    specialty: "all",
    selected: null,
    collapsed: {},
    drawer: null,   // CPT code whose descriptions are open
    picker: false,    // Add Code dialog open
    pickerQ: "",
    pickerPick: null, // the one code chosen in that dialog
    modal: null,    // { mode: "add" | "rename", id }
    confirm: null,  // { kind: "code" | "group", id } pending delete
  };

  /* --------------------------------------------------------- data views */

  /* Groups matching the search box and the specialty filter. Search covers
     the group name and every code and description inside it, so a user who
     remembers only the code can still find the group holding it. */
  function visibleGroups() {
    var q = state.q.trim().toLowerCase();
    return D.DATA.procedureGroups.filter(function (g) {
      if (state.specialty !== "all" && g.specialty !== state.specialty) return false;
      if (!q) return true;
      if (g.name.toLowerCase().indexOf(q) !== -1) return true;
      return g.codes.some(function (c) {
        return (c[0] + " " + c[1]).toLowerCase().indexOf(q) !== -1;
      });
    });
  }

  /* Keep the selection on something that is actually on screen. */
  function normalise() {
    var list = visibleGroups();
    var ok = list.some(function (g) { return g.id === state.selected; });
    if (!ok) state.selected = list.length ? list[0].id : null;
  }

  function current() {
    return state.selected ? D.groupById(state.selected) : null;
  }

  /* ------------------------------------------------------------ toolbar */

  function toolbar() {
    return (
      '<div class="pg-toolbar">' +
      '<div class="ss-field">' +
      '<label for="pg-q">Search</label>' +
      '<input id="pg-q" type="text" autocomplete="off" ' +
      'placeholder="Search by group name, code or description" value="' +
      D.esc(state.q) + '" />' +
      "</div>" +
      '<div class="ss-field">' +
      '<label for="pg-specialty">Specialty</label>' +
      '<select id="pg-specialty">' +
      '<option value="all"' + (state.specialty === "all" ? " selected" : "") +
      ">All specialties</option>" +
      D.specialtyOptions(state.specialty) +
      "</select>" +
      "</div>" +
      "</div>"
    );
  }

  /* --------------------------------------------------------------- rail */

  function rail() {
    var sections = D.bySpecialty(visibleGroups());
    if (!sections.length) {
      return '<p class="ss-empty">No procedure groups match this search.</p>';
    }

    return sections
      .map(function (sec) {
        var isCollapsed = !!state.collapsed[sec.key];
        /* The name selects the group; edit and delete sit alongside it so
           the actions stay with the thing they act on. */
        var items = sec.items
          .map(function (g) {
            return (
              '<div class="pg-grow' +
              (g.id === state.selected ? " is-active" : "") + '">' +
              '<button type="button" class="ss-gitem" data-item="' +
              D.esc(g.id) + '" title="' + D.esc(g.name) + '">' +
              D.esc(g.name) + "</button>" +
              '<span class="pg-grow-tools">' +
              '<button type="button" class="ss-icon-btn" data-edit="' +
              D.esc(g.id) + '" title="Rename group">&#9998;</button>' +
              '<button type="button" class="ss-icon-btn danger" data-delgrp="' +
              D.esc(g.id) + '" title="Delete group">&#128465;</button>' +
              "</span></div>"
            );
          })
          .join("");

        return (
          '<button type="button" class="ss-ghead' +
          (isCollapsed ? " is-collapsed" : "") +
          '" data-sec="' + D.esc(sec.key) + '">' +
          '<span class="ss-gcaret"></span>' + D.esc(sec.name) +
          '<span class="ss-gcount">' + sec.items.length + "</span></button>" +
          '<div class="ss-gitems"' + (isCollapsed ? " hidden" : "") + ">" +
          items + "</div>"
        );
      })
      .join("");
  }

  /* ------------------------------------------------------------- detail */

  var FRIENDLY_INFO =
    "RCM agent uses patient-friendly, natural language descriptions of " +
    "medical procedures based on a predefined CPT mapping table, making it " +
    "easier for patients to understand their medical charges. Where a mapped " +
    "description is unavailable, the agent uses the procedure description " +
    "from the PMS.";

  function codeRows(g) {
    if (!g.codes.length) {
      return '<tr><td colspan="4"><p class="ss-empty">' +
        "No codes in this group yet. Use Add Code to file one." +
        "</p></td></tr>";
    }

    return g.codes
      .map(function (c) {
        var code = c[0];
        var f = D.friendlyFor(code);
        /* The same code can sit in several groups, and the descriptions
           belong to the code, so note where else an edit will show up. */
        var shared = D.groupsHolding(code).filter(function (x) {
          return x.id !== g.id;
        });
        return (
          '<tr data-row="' + D.esc(code) + '">' +
          '<td class="pg-code">' +
          /* The code opens the descriptions: it is the thing they belong
             to, and it stays in one place as the table grows. */
          '<button type="button" class="pg-codebtn" data-friendly="' +
          D.esc(code) + '" title="Edit patient-friendly descriptions">' +
          D.esc(code) + "</button>" +
          (shared.length
            ? '<span class="pg-shared" title="Also in ' +
              D.esc(shared.map(function (x) { return x.name; }).join(", ")) +
              '. These descriptions are shared.">in ' + shared.length +
              " more</span>"
            : "") +
          "</td>" +
          "<td>" + D.esc(c[1]) + "</td>" +
          '<td class="pg-interval">' +
          '<span class="pg-ival' + (D.intervalOf(code) ? "" : " is-none") + '">' +
          D.esc(D.monthsLabel(D.intervalOf(code))) + "</span></td>" +
          '<td class="pg-actions">' +
          '<button type="button" class="ss-icon-btn danger" data-del="' +
          D.esc(code) + '" title="Remove code">&#128465;</button>' +
          "</td></tr>"
        );
      })
      .join("");
  }

  function detail() {
    var g = current();
    if (!g) {
      return '<div class="pg-detail"><p class="ss-empty">' +
        "Select a procedure group to see its codes." + "</p></div>";
    }

    return (
      '<div class="pg-detail">' +
      '<div class="pg-detail-head">' +
      "<div>" +
      "<h2>" + D.esc(g.name) + "</h2>" +
      '<p class="pg-detail-sub">' + D.esc(g.specialty).toUpperCase() + "</p>" +
      "</div>" +
      '<div class="pg-detail-tools">' +
      '<button type="button" class="ss-btn" id="pg-addcode">+ Add Code</button>' +
      "</div>" +
      "</div>" +
      '<table class="pg-table">' +
      "<thead><tr>" +
      '<th>Code <span class="ss-info" title="' + D.esc(FRIENDLY_INFO) +
      '">i</span></th>' +
      "<th>Description</th>" +
      '<th class="pg-interval">Follow-up <span class="ss-info" ' +
      'title="How long after this procedure a patient becomes due again. ' +
      'Set it on the code, since one group can hold codes recalled on ' +
      'different schedules. Edit it by clicking the code.">i</span></th>' +
      '<th class="pg-actions">Actions</th>' +
      "</tr></thead>" +
      "<tbody>" + codeRows(g) + "</tbody>" +
      "</table>" +
      "</div>"
    );
  }

  /* --------------------------------------------------------- add a code */

  /* One code at a time: the field shows the current pick, the list below
     chooses it, and Add files it into the group. */
  function picker(g) {
    var q = state.pickerQ.trim().toLowerCase();
    var have = {};
    g.codes.forEach(function (c) { have[c[0]] = true; });

    var avail = D.PMS_CATALOGUE.filter(function (c) { return !have[c[0]]; });

    /* Below the minimum query length the list is the unfiltered catalogue,
       which is long but still browsable. */
    var matches = q.length >= 3
      ? avail.filter(function (c) {
          return (c[0] + " " + c[1]).toLowerCase().indexOf(q) !== -1;
        })
      : avail;

    var rows = matches.length
      ? matches.slice(0, 60).map(function (c) {
          /* A code may belong to several groups, so other groups holding it
             are shown for context, not as a block on adding it here. */
          var others = D.groupsHolding(c[0]).filter(function (x) {
            return x.id !== g.id;
          });
          var on = state.pickerPick === c[0];
          return (
            '<button type="button" class="pg-opt' + (on ? " is-on" : "") +
            '" data-pick-code="' + D.esc(c[0]) + '">' +
            '<span class="pg-opt-tick">' + (on ? "&#10003;" : "") + "</span>" +
            '<span class="pg-opt-text">' +
            '<strong>' + D.esc(c[0]) + "</strong>" +
            "<em>" + D.esc(c[1]) + "</em>" +
            "</span>" +
            (others.length
              ? '<span class="pg-opt-in">also in ' +
                D.esc(others.map(function (x) { return x.name; }).join(", ")) +
                "</span>"
              : "") +
            "</button>"
          );
        }).join("")
      : '<p class="ss-empty">No matching codes from the PMS.</p>';

    var picked = state.pickerPick
      ? D.PMS_CATALOGUE.filter(function (c) { return c[0] === state.pickerPick; })[0]
      : null;

    return (
      '<div class="ss-modal-back">' +
      '<div class="ss-modal pg-addmodal" role="dialog" aria-label="Add a CPT code">' +
      '<div class="pg-addmodal-head">' +
      "<h3>Add New CPT Code</h3>" +
      '<button type="button" class="ss-icon-btn" data-pick-close ' +
      'title="Close">&#10005;</button>' +
      "</div>" +
      '<label class="ss-label">CPT Code</label>' +
      '<div class="pg-chosen' + (picked ? " is-set" : "") + '">' +
      (picked
        ? "<strong>" + D.esc(picked[0]) + "</strong><em>" +
          D.esc(picked[1]) + "</em>" +
          '<button type="button" class="pg-chosen-x" data-pick-clear ' +
          'title="Clear">&#10005;</button>'
        : '<span class="pg-chosen-ph">No code selected yet</span>') +
      "</div>" +
      '<div class="pg-search">' +
      '<span class="pg-search-icon">&#128269;</span>' +
      '<input type="text" id="pg-pick-q" autocomplete="off" ' +
      'placeholder="Type at least 3 characters to search by code or description..." ' +
      'value="' + D.esc(state.pickerQ) + '" />' +
      "</div>" +
      '<div class="pg-optlist">' + rows + "</div>" +
      '<div class="ss-modal-foot">' +
      '<button type="button" class="ss-btn ghost" data-pick-close>Cancel</button>' +
      '<button type="button" class="ss-btn" data-pick-add' +
      (picked ? "" : " disabled") + ">Add Code</button>" +
      "</div></div></div>"
    );
  }

  /* ------------------------------------------------------------- drawer */

  function drawer() {
    if (!state.drawer) return "";
    var code = state.drawer;
    var g = current();
    var entry = g && g.codes.filter(function (c) { return c[0] === code; })[0];
    if (!entry) return "";
    var f = D.friendlyFor(code);
    /* The wording is attached to the code, so say which other groups will
       show the same text before someone edits it. */
    var shared = D.groupsHolding(code).filter(function (x) { return x.id !== g.id; });

    return (
      '<div class="pg-scrim" data-drawer-close></div>' +
      '<aside class="pg-drawer" role="dialog" aria-label="Patient-friendly descriptions">' +
      '<div class="pg-drawer-head">' +
      "<div>" +
      "<h3>" + D.esc(code) + "</h3>" +
      '<p class="pg-drawer-sub">' + D.esc(entry[1]) + "</p>" +
      "</div>" +
      '<button type="button" class="ss-icon-btn" data-drawer-close ' +
      'title="Close">&#10005;</button>' +
      "</div>" +
      '<div class="pg-drawer-body">' +
      '<p class="pg-drawer-note">' + D.esc(FRIENDLY_INFO) + "</p>" +
      (shared.length
        ? '<p class="pg-drawer-shared">This code is also in ' +
          D.esc(shared.map(function (x) { return x.name; }).join(", ")) +
          ". These descriptions are shared, so edits here apply there too.</p>"
        : "") +
      '<label class="ss-label" for="pg-ival">Follow-up interval</label>' +
      '<div class="pg-ival-row">' +
      '<input id="pg-ival" type="number" min="0" step="1" value="' +
      D.intervalOf(code) + '" />' +
      '<span class="pg-ival-unit">months</span>' +
      '<span class="pg-ival-read">' + D.esc(D.monthsLabel(D.intervalOf(code))) +
      "</span>" +
      "</div>" +
      '<p class="pg-ival-hint">Set 0 if patients are never recalled for this ' +
      "code.</p>" +
      '<label class="ss-label" for="pg-fshort">' +
      "Patient Friendly Short Description</label>" +
      '<textarea id="pg-fshort" rows="2" ' +
      'placeholder="A few words the agent can say in place of the code">' +
      D.esc(f.short) + "</textarea>" +
      '<label class="ss-label" for="pg-flong">' +
      "Patient Friendly Long Description</label>" +
      '<textarea id="pg-flong" rows="6" ' +
      'placeholder="A sentence or two explaining the procedure in plain language">' +
      D.esc(f.long) + "</textarea>" +
      "</div>" +
      '<div class="pg-drawer-foot">' +
      '<button type="button" class="ss-btn" data-drawer-close>Done</button>' +
      "</div>" +
      "</aside>"
    );
  }

  /* -------------------------------------------------------------- modal */

  function modal() {
    if (!state.modal) return "";
    var isAdd = state.modal.mode === "add";
    var g = isAdd ? null : D.groupById(state.modal.id);
    if (!isAdd && !g) return "";

    var sp = isAdd
      ? (state.specialty !== "all" ? state.specialty : D.SPECIALTIES[0])
      : g.specialty;

    return (
      '<div class="ss-modal-back">' +
      '<div class="ss-modal pg-plainmodal" role="dialog">' +
      "<h3>" + (isAdd ? "Add procedure group" : "Rename procedure group") + "</h3>" +
      '<label class="ss-label" for="pg-name">Group name</label>' +
      '<input id="pg-name" type="text" autocomplete="off" value="' +
      D.esc(isAdd ? "" : g.name) + '" placeholder="e.g. Neurotoxin" />' +
      '<label class="ss-label" for="pg-sp">Specialty</label>' +
      '<select id="pg-sp">' + D.specialtyOptions(sp) + "</select>" +
      '<div class="ss-modal-foot">' +
      '<button type="button" class="ss-btn ghost" data-modal-cancel>Cancel</button>' +
      '<button type="button" class="ss-btn" data-modal-save>' +
      (isAdd ? "Add group" : "Save") + "</button>" +
      "</div></div></div>"
    );
  }

  function confirmBox() {
    if (!state.confirm) return "";
    var isGroup = state.confirm.kind === "group";
    var g = isGroup ? D.groupById(state.confirm.id) : null;
    if (isGroup && !g) return "";

    var body = isGroup
      ? "<p>Procedure group <strong>" + D.esc(g.name) + "</strong> and its " +
        (g.codes.length === 1 ? "1 code" : g.codes.length + " codes") +
        " will be removed. Campaigns targeting this group will stop matching " +
        "anyone. The codes stay in the PMS and can be filed into another group.</p>"
      : "<p>Code <strong>" + D.esc(state.confirm.id) + "</strong> will be taken " +
        "out of this group. Campaigns targeting this group will stop matching it.</p>";

    return (
      '<div class="ss-modal-back">' +
      '<div class="ss-modal pg-plainmodal" role="dialog">' +
      "<h3>" + (isGroup ? "Delete this group?" : "Remove this code?") + "</h3>" +
      body +
      '<div class="ss-modal-foot">' +
      '<button type="button" class="ss-btn ghost" data-del-no>Cancel</button>' +
      '<button type="button" class="ss-btn danger" data-del-yes>' +
      (isGroup ? "Delete group" : "Remove") + "</button>" +
      "</div></div></div>"
    );
  }

  /* ------------------------------------------------------------- render */

  function render() {
    normalise();

    host.innerHTML =
      toolbar() +
      '<div class="ss-split">' +
      '<div class="ss-pane">' +
      '<div class="ss-pane-head"><h2>Procedure Groups</h2>' +
      '<button type="button" class="ss-btn" id="pg-add">+ Add Group</button>' +
      "</div>" +
      '<div class="ss-pane-body ss-glist">' + rail() + "</div>" +
      "</div>" +
      '<div class="ss-pane">' + detail() + "</div>" +
      "</div>" +
      drawer() +
      (state.picker && current() ? picker(current()) : "") +
      modal() +
      confirmBox();

    wire();
    positionDrawer();
  }

  /* The drawer and its scrim start below the topbar, which has no fixed
     height, so measure it rather than hard-coding a value. */
  function positionDrawer() {
    if (!state.drawer) return;
    var bar = document.querySelector(".topbar");
    var top = bar ? Math.round(bar.getBoundingClientRect().bottom) : 0;
    document.documentElement.style.setProperty("--pg-top", top + "px");
  }

  /* Put the caret back where it was after a re-render, so typing in the
     search box is not interrupted. */
  function focusEnd(sel) {
    var el = host.querySelector(sel);
    if (!el) return;
    el.focus();
    var n = el.value.length;
    el.setSelectionRange(n, n);
  }

  function closePicker() {
    state.picker = false;
    state.pickerPick = null;
    state.pickerQ = "";
    render();
  }

  /* -------------------------------------------------------------- events */

  function wire() {
    var q = host.querySelector("#pg-q");
    if (q) {
      q.addEventListener("input", function () {
        state.q = q.value;
        render();
        focusEnd("#pg-q");
      });
    }

    var sp = host.querySelector("#pg-specialty");
    if (sp) {
      sp.addEventListener("change", function () {
        state.specialty = sp.value;
        render();
      });
    }

    host.querySelectorAll("[data-sec]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-sec");
        state.collapsed[k] = !state.collapsed[k];
        render();
      });
    });

    host.querySelectorAll("[data-item]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.selected = b.getAttribute("data-item");
        state.picker = false;
        render();
      });
    });

    // --- add / rename group
    var add = host.querySelector("#pg-add");
    if (add) {
      add.addEventListener("click", function () {
        state.modal = { mode: "add" };
        render();
      });
    }
    host.querySelectorAll("[data-edit]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.modal = { mode: "rename", id: b.getAttribute("data-edit") };
        render();
      });
    });
    host.querySelectorAll("[data-delgrp]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.confirm = { kind: "group", id: b.getAttribute("data-delgrp") };
        render();
      });
    });
    host.querySelectorAll("[data-modal-cancel]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.modal = null;
        render();
      });
    });
    host.querySelectorAll("[data-modal-save]").forEach(function (b) {
      b.addEventListener("click", function () {
        var name = (host.querySelector("#pg-name").value || "").trim();
        var spec = host.querySelector("#pg-sp").value;
        if (!name) return;
        if (state.modal.mode === "add") {
          var id = "pg-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-") +
            "-" + Date.now().toString(36);
          D.DATA.procedureGroups.push(
            { id: id, name: name, specialty: spec, codes: [] }
          );
          state.selected = id;
        } else {
          var g = D.groupById(state.modal.id);
          if (g) { g.name = name; g.specialty = spec; }
        }
        state.modal = null;
        render();
      });
    });

    // --- add a code
    var addCode = host.querySelector("#pg-addcode");
    if (addCode) {
      addCode.addEventListener("click", function () {
        state.picker = true;
        state.pickerQ = "";
        state.pickerPick = null;
        render();
      });
    }
    host.querySelectorAll("[data-pick-close]").forEach(function (b) {
      b.addEventListener("click", closePicker);
    });
    var pq = host.querySelector("#pg-pick-q");
    if (pq) {
      pq.addEventListener("input", function () {
        state.pickerQ = pq.value;
        render();
        focusEnd("#pg-pick-q");
      });
    }
    host.querySelectorAll("[data-pick-code]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.pickerPick = b.getAttribute("data-pick-code");
        render();
      });
    });
    host.querySelectorAll("[data-pick-clear]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.pickerPick = null;
        render();
      });
    });
    host.querySelectorAll("[data-pick-add]").forEach(function (b) {
      b.addEventListener("click", function () {
        var entry = D.PMS_CATALOGUE.filter(function (c) {
          return c[0] === state.pickerPick;
        })[0];
        var g = current();
        if (entry && g) g.codes.push([entry[0], entry[1]]);
        closePicker();
      });
    });

    // --- remove a code
    host.querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.confirm = { kind: "code", id: b.getAttribute("data-del") };
        render();
      });
    });
    host.querySelectorAll("[data-del-no]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.confirm = null;
        render();
      });
    });
    host.querySelectorAll("[data-del-yes]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (state.confirm.kind === "group") {
          var id = state.confirm.id;
          D.DATA.procedureGroups = D.DATA.procedureGroups.filter(function (x) {
            return x.id !== id;
          });
          if (state.selected === id) state.selected = null;
        } else {
          var g = current();
          if (g) {
            g.codes = g.codes.filter(function (c) {
              return c[0] !== state.confirm.id;
            });
          }
        }
        state.confirm = null;
        render();
      });
    });

    // --- patient-friendly descriptions drawer
    host.querySelectorAll("[data-friendly]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.drawer = b.getAttribute("data-friendly");
        render();
      });
    });
    host.querySelectorAll("[data-drawer-close]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.drawer = null;
        render();
      });
    });

    /* The textareas write straight to the model on each keystroke, with no
       re-render, so the caret stays put. The table catches up when the
       drawer closes. */
    /* The interval shows in the grid, so re-render on change to keep the
       two in step. Fires on commit, not per keystroke, so the field keeps
       focus while typing. */
    var iv = host.querySelector("#pg-ival");
    if (iv) {
      iv.addEventListener("change", function () {
        D.setInterval(state.drawer, iv.value);
        render();
      });
    }

    var fs = host.querySelector("#pg-fshort");
    if (fs) {
      fs.addEventListener("input", function () {
        D.setFriendly(state.drawer, "short", fs.value);
      });
    }
    var fl = host.querySelector("#pg-flong");
    if (fl) {
      fl.addEventListener("input", function () {
        D.setFriendly(state.drawer, "long", fl.value);
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    host = document.querySelector(".ss-shell");
    if (!host) return;
    render();
    window.addEventListener("resize", positionDrawer);
  });
})();
