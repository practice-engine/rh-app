/* Appointment Types: the master list, and their mapping to procedure groups.

   Appointment types sync from the PMS. What is configured here is which
   procedure groups each one resolves, so booking it marks a recalled patient
   as rebooked. Service lines then link the types they use. */
(function () {
  "use strict";

  var D = window.CD;
  if (!D) return;

  var host = document.querySelector(".ss-shell");
  if (!host) return;

  var state = { q: "", filter: "all", specialty: "all", selected: null };

  function types() {
    var q = state.q.toLowerCase();
    return D.DATA.appointmentTypes.filter(function (a) {
      if (!D.matchesSpecialty(D.specialtiesOfAppt(a.id), state.specialty)) return false;
      if (state.filter === "unmapped" && a.groups.length) return false;
      if (state.filter === "unlinked" && D.linesUsingAppt(a.id).length) return false;
      if (!q) return true;
      return a.name.toLowerCase().indexOf(q) !== -1;
    });
  }

  function normalise() {
    var list = types();
    if (!list.length) { state.selected = null; return; }
    if (!list.some(function (a) { return a.id === state.selected; })) {
      state.selected = list[0].id;
    }
  }

  /* ----------------------------------------------------------- header */

  function header() {
    var unmapped = D.DATA.appointmentTypes.filter(function (a) { return !a.groups.length; }).length;
    var unlinked = D.DATA.appointmentTypes.filter(function (a) {
      return !D.linesUsingAppt(a.id).length;
    }).length;

    return (
      '<div class="sl2-head">' +
      "<div><h2>Appointment Types</h2>" +
      "<p>Which procedure groups each appointment type resolves. Booking a mapped type closes the recall.</p></div>" +
      '<div class="sl2-head-right">' +
      '<div class="ss-field"><label for="at-specialty">Specialty</label>' +
      '<select id="at-specialty">' +
      '<option value="all"' + (state.specialty === "all" ? " selected" : "") + ">All specialties</option>" +
      D.specialtyOptions(state.specialty) +
      "</select></div>" +
      '<div class="ss-field"><label for="at-filter">Show</label>' +
      '<select id="at-filter">' +
      '<option value="all"' + (state.filter === "all" ? " selected" : "") + ">All types</option>" +
      '<option value="unmapped"' + (state.filter === "unmapped" ? " selected" : "") + ">" +
      "Unmapped (" + unmapped + ")</option>" +
      '<option value="unlinked"' + (state.filter === "unlinked" ? " selected" : "") + ">" +
      "Not in a service line (" + unlinked + ")</option>" +
      "</select></div>" +
      '<div class="ss-field"><label for="at-q">Search</label>' +
      '<input id="at-q" type="text" placeholder="Search appointment types" value="' +
      D.esc(state.q) + '" autocomplete="off" /></div>' +
      "</div></div>" +

      // Say plainly where these rows come from, so nobody looks for an Add button.
      '<div class="ss-source"><span class="ss-pms">PMS</span>' +
      "<span>Appointment types are mirrored from the practice management system. " +
      "They cannot be created, renamed or deleted here. What you set on this tab is " +
      "which procedure groups each one resolves.</span></div>"
    );
  }

  /* ------------------------------------------------------------- rail */

  function rail() {
    var list = types();
    return (
      '<div class="sl2-rail">' +
      (list.length
        // Appointment types come from the PMS, so there is nothing to rename
        // or delete here: just the name, and a flag when it is unmapped.
        ? list.map(function (a) {
            return (
              '<div class="pg-item' + (a.id === state.selected ? " is-active" : "") + '">' +
              '<button type="button" class="pg-item-name" data-at="' + a.id + '">' +
              D.esc(a.name) + "</button>" +
              (a.groups.length
                ? ""
                : '<span class="sl2-line-flag" title="Not mapped to a procedure group">!</span>') +
              "</div>"
            );
          }).join("")
        : '<p class="sl-empty">No appointment types match.</p>') +
      "</div>"
    );
  }

  /* ----------------------------------------------------------- detail */

  function detail() {
    var a = D.apptById(state.selected);
    if (!a) return '<div class="sl2-detail"><p class="sl-empty">Select an appointment type.</p></div>';

    return (
      '<div class="sl2-detail">' +
      '<div class="sl2-title">' +
      "<div><h2>" + D.esc(a.name) + ' <span class="ss-pms">PMS</span></h2>' +
      '<p class="sl2-crumb">' +
      (a.groups.length
        ? "resolves " + a.groups.map(function (gid) {
            var g = D.groupById(gid);
            return g ? g.name : gid;
          }).join(", ")
        : "not mapped to any procedure group") +
      "</p></div>" +
      (a.groups.length
        ? '<span class="sl-status ok">&#10003; Mapped</span>'
        : '<span class="sl-status warn">&#9888;&#65038; Unmapped</span>') +
      "</div>" +

      '<section class="sl2-panel">' +
      '<div class="sl2-panel-head">' +
      "<div><h3>Resolves these procedure groups</h3>" +
      "<p>Tick every group this appointment resolves. A patient recalled for a ticked group stops being contacted once they book this. Mapping applies to every service line that links this type.</p></div>" +
      '<span class="ss-section-note">' + a.groups.length + " of " +
      D.DATA.procedureGroups.length + " selected</span></div>" +
      (D.DATA.procedureGroups.length
        ? '<div class="sl2-chiprow" style="padding-bottom:14px">' +
          D.DATA.procedureGroups.map(function (g) {
            var on = a.groups.indexOf(g.id) !== -1;
            return (
              '<label class="sl-chip' + (on ? " is-on" : "") + '">' +
              '<input type="checkbox" data-map="' + g.id + '"' + (on ? " checked" : "") + " />" +
              '<span class="sl-chip-tick">' + (on ? "&#10003;" : "&#43;") + "</span>" +
              D.esc(g.name) +
              '<span class="sl2-chip-n">' + g.codes.length + "</span></label>"
            );
          }).join("") +
          "</div>"
        : '<p class="sl-empty">No procedure groups defined yet.</p>') +
      "</section></div>"
    );
  }

  /* ----------------------------------------------------------- render */

  function render() {
    normalise();
    host.innerHTML = header() + '<div class="sl2-split">' + rail() + detail() + "</div>";
    wire();
  }

  function wire() {
    var q = host.querySelector("#at-q");
    q.addEventListener("input", function () {
      state.q = q.value;
      render();
      var f = host.querySelector("#at-q");
      f.focus();
      f.setSelectionRange(f.value.length, f.value.length);
    });
    host.querySelector("#at-filter").addEventListener("change", function (e) {
      state.filter = e.target.value;
      render();
    });
    host.querySelector("#at-specialty").addEventListener("change", function (e) {
      state.specialty = e.target.value;
      render();
    });
    host.querySelectorAll("[data-at]").forEach(function (b) {
      b.addEventListener("click", function () {
        state.selected = b.getAttribute("data-at");
        render();
      });
    });
    host.querySelectorAll("[data-map]").forEach(function (box) {
      box.addEventListener("change", function () {
        var a = D.apptById(state.selected);
        if (!a) return;
        var gid = box.getAttribute("data-map");
        var i = a.groups.indexOf(gid);
        if (box.checked && i === -1) a.groups.push(gid);
        if (!box.checked && i !== -1) a.groups.splice(i, 1);
        render();
      });
    });
  }

  render();
})();
