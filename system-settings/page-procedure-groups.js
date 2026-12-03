/* Procedure Groups: the master list.

   A group is defined once here, with its CPT codes and each code's follow-up
   interval, then linked by any number of service lines. Because a change here
   reaches every line that links the group, the UI says which lines are
   affected before anything destructive happens. */
(function () {
  "use strict";

  var D = window.CD;
  if (!D) return;

  var host = document.querySelector(".ss-shell");
  if (!host) return;

  var state = {
    q: "",
    specialty: "all",
    selected: null,
    picker: false,
    pickerQ: "",
    confirmCode: null,
    adding: false,
  };

  function groups() {
    var q = state.q.toLowerCase();
    return D.DATA.procedureGroups.filter(function (g) {
      if (!D.matchesSpecialty(D.specialtiesOfGroup(g.id), state.specialty)) return false;
      if (!q) return true;
      if (g.name.toLowerCase().indexOf(q) !== -1) return true;
      return g.codes.some(function (c) {
        return c[0].toLowerCase().indexOf(q) !== -1 || c[1].toLowerCase().indexOf(q) !== -1;
      });
    });
  }

  function normalise() {
    var list = groups();
    if (!list.length) { state.selected = null; return; }
    if (!list.some(function (g) { return g.id === state.selected; })) {
      state.selected = list[0].id;
    }
  }

  /* ----------------------------------------------------------- header */

  function header() {
    return (
      '<div class="sl2-head">' +
      "<div><h2>Procedure Groups</h2>" +
      "<p>CPT codes grouped into the procedures a campaign can recall. Defined once, then linked by any service line.</p></div>" +
      '<div class="sl2-head-right">' +
      '<div class="ss-field"><label for="pg-specialty">Specialty</label>' +
      '<select id="pg-specialty">' +
      '<option value="all"' + (state.specialty === "all" ? " selected" : "") + ">All specialties</option>" +
      D.specialtyOptions(state.specialty) +
      "</select></div>" +
      '<div class="ss-field"><label for="pg-q">Search</label>' +
      '<input id="pg-q" type="text" placeholder="Search groups, codes or descriptions" value="' +
      D.esc(state.q) + '" autocomplete="off" /></div>' +
      "</div></div>" +

      // CPT codes are the PMS's; the grouping and intervals are ours.
      '<div class="ss-source"><span class="ss-pms">PMS</span>' +
      "<span>CPT codes are mirrored from the practice management system. " +
      "Groups and follow-up intervals are defined here, and a group is available " +
      "to any service line that links it.</span></div>"
    );
  }

  /* ------------------------------------------------------------- rail */

  /* Name plus edit and delete icons, nothing else. */
  function rail() {
    var list = groups();
    return (
      '<div class="sl2-rail">' +
      (list.length
        ? list.map(function (g) {
            return (
              '<div class="pg-item' + (g.id === state.selected ? " is-active" : "") + '">' +
              '<button type="button" class="pg-item-name" data-grp="' + g.id + '">' +
              D.esc(g.name) + "</button>" +
              '<button type="button" class="pg-icon" data-rename="' + g.id +
              '" title="Rename group">&#9998;</button>' +
              '<button type="button" class="pg-icon danger" data-del-group="' + g.id +
              '" title="Delete group">&#128465;</button>' +
              "</div>"
            );
          }).join("")
        : '<p class="sl-empty">No groups match.</p>') +
      '<button type="button" class="ss-btn ghost sl2-add-line" data-add>+ Add Procedure Group</button>' +
      "</div>"
    );
  }

  /* ----------------------------------------------------------- detail */

  function detail() {
    var g = D.groupById(state.selected);
    if (!g) return '<div class="sl2-detail"><p class="sl-empty">Select a procedure group.</p></div>';

    var resolvedBy = D.DATA.appointmentTypes.filter(function (a) {
      return a.groups.indexOf(g.id) !== -1;
    });

    // One editable field for the interval. The unit label carries the meaning,
    // so no separate preview column is needed.
    var codes = g.codes.length
      ? g.codes.map(function (c) {
          var m = D.DATA.intervals[c[0]];
          var confirming = state.confirmCode === c[0];
          return (
            '<div class="pg-code' + (confirming ? " is-confirming" : "") + '">' +
            '<span class="sl2-cpt">' + D.esc(c[0]) + "</span>" +
            '<span class="sl2-desc">' + D.esc(c[1]) + "</span>" +
            '<span class="sl2-int">' +
            '<input type="number" min="0" step="1" data-months="' + c[0] +
            '" value="' + (m || 0) + '" aria-label="Follow-up months for ' + D.esc(c[0]) + '" />' +
            "<span>months</span>" +
            (m ? "" : '<span class="pg-never">never recalled</span>') +
            "</span>" +
            (confirming
              ? '<span class="sl2-confirm">Remove?' +
                '<button type="button" class="ss-link danger" data-del-yes="' + c[0] + '">Yes</button>' +
                '<button type="button" class="ss-link" data-del-no>Cancel</button></span>'
              : '<button type="button" class="pg-icon danger" data-del="' + c[0] +
                '" title="Remove code from this group">&#128465;</button>') +
            "</div>"
          );
        }).join("")
      : '<p class="sl-empty">No CPT codes yet. Add one from the PMS catalogue.</p>';

    return (
      '<div class="sl2-detail">' +
      '<div class="sl2-title">' +
      "<div><h2>" + D.esc(g.name) + "</h2>" +
      '<p class="sl2-crumb">' + g.codes.length + " CPT codes &middot; " +
      (resolvedBy.length
        ? "resolved by " + resolvedBy.length + " appointment type" + (resolvedBy.length === 1 ? "" : "s")
        : "no appointment type resolves it") +
      "</p></div>" +
      "</div>" +

      '<section class="sl2-panel">' +
      '<div class="sl2-panel-head">' +
      "<div><h3>CPT codes</h3>" +
      "<p>The follow-up interval sets when a patient is due again. It applies wherever this group is linked. " +
      "A service line can exclude individual codes without changing this group.</p></div>" +
      "</div>" +
      '<div class="pg-code-head"><span>CPT code</span><span>Description</span>' +
      "<span>Follow-up interval</span><span></span></div>" +
      codes +
      (state.picker ? picker(g) : "") +
      '<div class="sl2-row-foot">' +
      (state.picker
        ? '<span class="sl2-foot-note">Pick codes above, then choose Done.</span>'
        : '<button type="button" class="ss-link" data-pick-open>+ Add CPT code</button>') +
      "</div></section></div>"
    );
  }

  function picker(g) {
    var q = state.pickerQ.toLowerCase();
    var have = {};
    g.codes.forEach(function (c) { have[c[0]] = true; });
    var avail = D.PMS_CATALOGUE.filter(function (c) {
      if (have[c[0]]) return false;
      if (!q) return true;
      return c[0].toLowerCase().indexOf(q) !== -1 || c[1].toLowerCase().indexOf(q) !== -1;
    });

    return (
      '<div class="sl2-picker">' +
      '<div class="sl2-picker-head">' +
      '<input type="text" id="pg-pick-q" placeholder="Search the PMS catalogue by code or description" value="' +
      D.esc(state.pickerQ) + '" autocomplete="off" />' +
      '<button type="button" class="ss-link" data-pick-close>Done</button></div>' +
      (avail.length
        ? '<div class="sl2-picker-list">' +
          avail.slice(0, 40).map(function (c) {
            var inOther = D.DATA.procedureGroups.filter(function (x) {
              return x.id !== g.id && x.codes.some(function (y) { return y[0] === c[0]; });
            })[0];
            return (
              '<button type="button" class="sl2-pick-opt" data-add-code="' + c[0] + '">' +
              '<span class="sl2-cpt">' + D.esc(c[0]) + "</span>" +
              "<span>" + D.esc(c[1]) +
              (inOther ? ' <span class="ss-tag">also in ' + D.esc(inOther.name) + "</span>" : "") +
              "</span>" +
              '<span class="sl2-pick-plus">+</span></button>'
            );
          }).join("") +
          "</div>"
        : '<p class="sl-empty">No matching codes left to add.</p>') +
      "</div>"
    );
  }

  /* Add and rename share one modal, matching the Diagnosis Groups dialog. */
  function dialog() {
    var renaming = !!state.renaming;
    var g = renaming ? D.groupById(state.renaming) : null;
    return (
      '<div class="ss-modal-back"' + (state.adding || renaming ? "" : " hidden") + ">" +
      '<div class="ss-modal">' +
      '<div class="ss-modal-head"><h3>' +
      (renaming ? "Rename Procedure Group" : "Add New Procedure Group") + "</h3>" +
      '<button type="button" class="ss-close" data-cancel>&#10005;</button></div>' +
      '<div class="ss-modal-body">' +
      '<div class="ss-field"><label>Group Name</label>' +
      '<input type="text" id="pg-new" placeholder="Enter group name" value="' +
      (g ? D.esc(g.name) : "") + '" /></div>' +
      "</div>" +
      '<div class="ss-modal-foot">' +
      '<button type="button" class="ss-btn ghost" data-cancel>Cancel</button>' +
      '<button type="button" class="ss-btn" data-save>' +
      (renaming ? "Save" : "Add Group") + "</button>" +
      "</div></div></div>"
    );
  }

  /* ----------------------------------------------------------- render */

  function render() {
    normalise();
    host.innerHTML =
      header() +
      '<div class="sl2-split">' + rail() + detail() + "</div>" +
      dialog();
    wire();
    if (state.adding || state.renaming) focusEnd("#pg-new");
  }

  function focusEnd(sel) {
    var el = host.querySelector(sel);
    if (!el) return;
    el.focus();
    if (el.setSelectionRange) el.setSelectionRange(el.value.length, el.value.length);
  }

  function wire() {
    var q = host.querySelector("#pg-q");
    q.addEventListener("input", function () {
      state.q = q.value;
      render();
      focusEnd("#pg-q");
    });

    host.querySelector("#pg-specialty").addEventListener("change", function (e) {
      state.specialty = e.target.value;
      render();
    });

    host.querySelectorAll("[data-grp]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.selected = b.getAttribute("data-grp");
        state.picker = false;
        state.confirmCode = null;
        render();
      });
    });

    host.querySelectorAll("[data-months]").forEach(function (i) {
      i.addEventListener("change", function () {
        var v = parseInt(i.value, 10);
        D.DATA.intervals[i.getAttribute("data-months")] = isNaN(v) || v < 0 ? 0 : v;
        render();
      });
    });

    var po = host.querySelector("[data-pick-open]");
    if (po) po.addEventListener("click", function () {
      state.picker = true;
      state.pickerQ = "";
      render();
      focusEnd("#pg-pick-q");
    });
    var pq = host.querySelector("#pg-pick-q");
    if (pq) pq.addEventListener("input", function () {
      state.pickerQ = pq.value;
      render();
      focusEnd("#pg-pick-q");
    });
    var pc = host.querySelector("[data-pick-close]");
    if (pc) pc.addEventListener("click", function () {
      state.picker = false;
      render();
    });
    host.querySelectorAll("[data-add-code]").forEach(function (b) {
      b.addEventListener("click", function () {
        var code = b.getAttribute("data-add-code");
        var g = D.groupById(state.selected);
        var entry = D.PMS_CATALOGUE.filter(function (c) { return c[0] === code; })[0];
        if (g && entry) g.codes.push([entry[0], entry[1]]);
        render();
        focusEnd("#pg-pick-q");
      });
    });

    // Removing a code affects every linked line, so name them.
    host.querySelectorAll("[data-del]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.confirmCode = b.getAttribute("data-del");
        render();
      });
    });
    var dn = host.querySelector("[data-del-no]");
    if (dn) dn.addEventListener("click", function () {
      state.confirmCode = null;
      render();
    });
    host.querySelectorAll("[data-del-yes]").forEach(function (b) {
      b.addEventListener("click", function () {
        var code = b.getAttribute("data-del-yes");
        var g = D.groupById(state.selected);
        if (g) g.codes = g.codes.filter(function (c) { return c[0] !== code; });
        // Any local exclusion of that code is now meaningless.
        D.DATA.serviceLines.forEach(function (sl) {
          if (sl.exCodes[state.selected]) {
            sl.exCodes[state.selected] = sl.exCodes[state.selected].filter(function (x) { return x !== code; });
            if (!sl.exCodes[state.selected].length) delete sl.exCodes[state.selected];
          }
        });
        state.confirmCode = null;
        render();
      });
    });

    var add = host.querySelector("[data-add]");
    if (add) add.addEventListener("click", function () {
      state.adding = true;
      state.renaming = null;
      render();
    });

    // The pencil icon on each row opens the same dialog in rename mode.
    host.querySelectorAll("[data-rename]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        state.renaming = b.getAttribute("data-rename");
        state.adding = false;
        render();
      });
    });

    var save = host.querySelector("[data-save]");
    if (save) save.addEventListener("click", function () {
      var f = host.querySelector("#pg-new");
      var name = f && f.value.trim();
      if (name) {
        if (state.renaming) {
          var g = D.groupById(state.renaming);
          if (g) g.name = name;
        } else {
          var id = "pg-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          D.DATA.procedureGroups.push({ id: id, name: name, codes: [] });
          state.selected = id;
          state.picker = true;
          state.pickerQ = "";
        }
      }
      state.adding = false;
      state.renaming = null;
      render();
    });

    host.querySelectorAll("[data-cancel]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.adding = false;
        state.renaming = null;
        render();
      });
    });

    host.querySelectorAll("[data-del-group]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-del-group");
        var g = D.groupById(id);
        if (!g) return;
        var lines = D.linesUsingGroup(id);
        var appts = D.DATA.appointmentTypes.filter(function (a) {
          return a.groups.indexOf(id) !== -1;
        });
        var msg = 'Delete the "' + g.name + '" procedure group?';
        if (lines.length || appts.length) {
          msg += "\n\nThis will unlink it from " + lines.length + " service line" +
                 (lines.length === 1 ? "" : "s") +
                 (lines.length ? " (" + lines.map(function (x) { return x.name; }).join(", ") + ")" : "") +
                 " and remove it from " + appts.length + " appointment type mapping" +
                 (appts.length === 1 ? "" : "s") + ".";
        }
        msg += "\n\nThe CPT codes stay in the PMS catalogue.";
        if (!window.confirm(msg)) return;

        D.DATA.procedureGroups = D.DATA.procedureGroups.filter(function (x) { return x.id !== id; });
        D.DATA.serviceLines.forEach(function (sl) {
          sl.groups = sl.groups.filter(function (x) { return x !== id; });
          delete sl.exCodes[id];
        });
        D.DATA.appointmentTypes.forEach(function (a) {
          a.groups = a.groups.filter(function (x) { return x !== id; });
        });
        state.selected = null;
        render();
      });
    });
  }

  render();
})();
