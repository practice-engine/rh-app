/* Service line configuration.

   The PMS is the system of record for CPT codes and appointment types: those
   sync in and are read-only here. What Recall Health owns is the structure
   placed over them, which is what makes campaigns possible:

     Service Line
       Procedure Groups   -> CPT codes, each with a follow-up interval
       Appointment Types  -> mapped to the procedure groups they resolve

   A campaign asks "who had this procedure and has not rebooked". That needs
   the codes that count as the procedure, the interval that makes a patient
   due, and the appointment types that count as rebooking. All three live in
   this one tree. */
(function () {
  "use strict";

  /* ------------------------------------------------------------- data */

  var DATA = {
    /* A service line LINKS shared masters rather than owning them, so one
       procedure group can serve several lines.

         groups / appts  - linked master ids
         exCodes         - CPT codes excluded in THIS line only, keyed by
                           group id. The master keeps every code; a line just
                           records which it does not use locally. */
    serviceLines: [
      { id: "sl-derm", name: "Medical Dermatology", specialty: "Dermatology", active: true,
        groups: ["pg-biopsy", "pg-destruction", "pg-excision"],
        appts: ["at-acne", "at-full-body", "at-lesion", "at-surgery"],
        exCodes: {} },
      { id: "sl-cosmetic", name: "Cosmetic Dermatology", specialty: "Dermatology", active: true,
        groups: ["pg-neurotoxin", "pg-filler"],
        appts: ["at-neurotoxin", "at-filler", "at-cosmetic-consult", "at-acleara"],
        exCodes: {} },
      { id: "sl-mohs", name: "Mohs Surgery", specialty: "Dermatology", active: true,
        // Mohs also recalls biopsies, the same master group Medical Derm uses.
        groups: ["pg-mohs", "pg-biopsy"],
        appts: ["at-mohs"],
        // ...but not the incisional biopsy code, which it never bills.
        exCodes: { "pg-biopsy": ["11106"] } },
      { id: "sl-path", name: "Dermatopathology", specialty: "Pathology", active: true,
        groups: ["pg-path"],
        appts: ["at-path-review"],
        exCodes: {} },
      { id: "sl-audiology", name: "Audiology", specialty: "Audiology", active: false,
        groups: [], appts: [], exCodes: {} },
    ],

    procedureGroups: [
      { id: "pg-neurotoxin", name: "Neurotoxin",
        codes: [
          ["J0585", "Botox (onabotulinumtoxinA), per unit"],
          ["J0586", "Dysport (abobotulinumtoxinA), per unit"],
          ["J0587", "Myobloc (rimabotulinumtoxinB), per unit"],
          ["J0588", "Xeomin (incobotulinumtoxinA), per unit"],
        ] },
      { id: "pg-filler", name: "Dermal Fillers",
        codes: [
          ["Q2026", "Radiesse injection, 0.1 ml"],
          ["Q2028", "Sculptra injection, 0.5 mg"],
          ["11950", "Subcutaneous injection of filling material, 1 cc or less"],
        ] },
      { id: "pg-biopsy", name: "Skin Biopsy",
        codes: [
          ["11102", "Tangential biopsy of skin, single lesion"],
          ["11104", "Punch biopsy of skin, single lesion"],
          ["11106", "Incisional biopsy of skin, single lesion"],
        ] },
      { id: "pg-destruction", name: "Lesion Destruction",
        codes: [
          ["17000", "Destruction of premalignant lesion, first lesion"],
          ["17003", "Destruction of premalignant lesions, 2 to 14"],
          ["17110", "Destruction of benign lesions, up to 14"],
        ] },
      { id: "pg-excision", name: "Excisions",
        codes: [
          ["11402", "Excision, benign lesion, trunk/arm/leg, 1.1 to 2.0 cm"],
          ["11602", "Excision, malignant lesion, trunk/arm/leg, 1.1 to 2.0 cm"],
        ] },
      { id: "pg-mohs", name: "Mohs Stages",
        codes: [
          ["17311", "Mohs surgery, first stage, head/neck/hands/feet"],
          ["17312", "Mohs surgery, each additional stage"],
          ["17313", "Mohs surgery, first stage, trunk/arms/legs"],
        ] },
      { id: "pg-path", name: "Pathology Reads",
        codes: [
          ["88305", "Level IV surgical pathology, gross and microscopic"],
          ["88304", "Level III surgical pathology, gross and microscopic"],
        ] },
    ],

    /* Appointment types belong to a service line and map to the procedure
       groups they resolve. Booking one marks a recalled patient as rebooked
       for those groups. */
    appointmentTypes: [
      { id: "at-neurotoxin", name: "Neurotoxin", groups: ["pg-neurotoxin"] },
      { id: "at-filler", name: "Filler", groups: ["pg-filler"] },
      { id: "at-cosmetic-consult", name: "Cosmetic Consult", groups: [] },
      { id: "at-acleara", name: "Acleara", groups: [] },
      { id: "at-acne", name: "Acne Follow up", groups: ["pg-destruction"] },
      { id: "at-full-body", name: "Full Body Skin Exam",
        groups: ["pg-biopsy", "pg-destruction"] },
      { id: "at-lesion", name: "Lesion of Concern",
        groups: ["pg-biopsy", "pg-excision"] },
      { id: "at-surgery", name: "Surgery", groups: ["pg-excision"] },
      { id: "at-mohs", name: "Mohs", groups: ["pg-mohs"] },
      { id: "at-path-review", name: "Pathology Review", groups: ["pg-path"] },
    ],

    /* Follow-up period in MONTHS, per CPT code rather than per group, so one
       group can hold codes recalled on different schedules: Myobloc runs
       longer than Botox even though both are neurotoxins. 0 means never
       recalled. */
    intervals: {
      J0585: 3, J0586: 3, J0587: 4, J0588: 3,
      Q2026: 6, Q2028: 6, 11950: 6,
      11102: 12, 11104: 12, 11106: 12,
      17000: 6, 17003: 6, 17110: 12,
      11402: 12, 11602: 6,
      17311: 6, 17312: 6, 17313: 6,
      88305: 0, 88304: 0,
    },
  };

  /* Codes and appointment types the PMS has sent that nobody has filed yet.
     These are the gaps that silently break campaigns, so the UI surfaces them
     rather than leaving them to be discovered when a recall misfires. */
  var PMS_UNFILED = {
    cpt: [
      ["J0775", "Collagenase, clostridium histolyticum, 0.01 mg"],
      ["15823", "Blepharoplasty, upper eyelid with excessive skin"],
      ["17380", "Electrolysis epilation, each 30 minutes"],
    ],
    appointmentTypes: [
      ["Laser Resurfacing", "sl-cosmetic"],
      ["Patch Testing", "sl-derm"],
    ],
  };

  /* The CPT catalogue the PMS exposes, searched when adding a code to a group.
     Codes already filed into a group are excluded from the picker. */
  var PMS_CATALOGUE = [
    ["J0585", "Botox (onabotulinumtoxinA), per unit"],
    ["J0586", "Dysport (abobotulinumtoxinA), per unit"],
    ["J0587", "Myobloc (rimabotulinumtoxinB), per unit"],
    ["J0588", "Xeomin (incobotulinumtoxinA), per unit"],
    ["J0775", "Collagenase, clostridium histolyticum, 0.01 mg"],
    ["Q2026", "Radiesse injection, 0.1 ml"],
    ["Q2028", "Sculptra injection, 0.5 mg"],
    ["11950", "Subcutaneous injection of filling material, 1 cc or less"],
    ["11951", "Subcutaneous injection of filling material, 1.1 to 5.0 cc"],
    ["11102", "Tangential biopsy of skin, single lesion"],
    ["11104", "Punch biopsy of skin, single lesion"],
    ["11106", "Incisional biopsy of skin, single lesion"],
    ["17000", "Destruction of premalignant lesion, first lesion"],
    ["17003", "Destruction of premalignant lesions, 2 to 14"],
    ["17004", "Destruction of premalignant lesions, 15 or more"],
    ["17110", "Destruction of benign lesions, up to 14"],
    ["17111", "Destruction of benign lesions, 15 or more"],
    ["11402", "Excision, benign lesion, trunk/arm/leg, 1.1 to 2.0 cm"],
    ["11602", "Excision, malignant lesion, trunk/arm/leg, 1.1 to 2.0 cm"],
    ["11603", "Excision, malignant lesion, trunk/arm/leg, 2.1 to 3.0 cm"],
    ["17311", "Mohs surgery, first stage, head/neck/hands/feet"],
    ["17312", "Mohs surgery, each additional stage"],
    ["17313", "Mohs surgery, first stage, trunk/arms/legs"],
    ["17314", "Mohs surgery, each additional stage, trunk/arms/legs"],
    ["88305", "Level IV surgical pathology, gross and microscopic"],
    ["88304", "Level III surgical pathology, gross and microscopic"],
    ["15823", "Blepharoplasty, upper eyelid with excessive skin"],
    ["17380", "Electrolysis epilation, each 30 minutes"],
    ["96910", "Photochemotherapy, tar and ultraviolet B"],
    ["96920", "Laser treatment for psoriasis, under 250 sq cm"],
  ];

  /* Codes not yet in any procedure group. */
  function unfiledCodes() {
    var filed = {};
    DATA.procedureGroups.forEach(function (g) {
      g.codes.forEach(function (c) { filed[c[0]] = true; });
    });
    return PMS_CATALOGUE.filter(function (c) { return !filed[c[0]]; });
  }

  /* -------------------------------------------------------- utilities */

  /* Everything a campaign needs that is not yet configured. Each entry names
     the concrete consequence, since "unmapped" on its own means nothing to
     someone deciding whether to care. */
  function gaps() {
    var out = [];

    DATA.appointmentTypes.forEach(function (a) {
      if (!a.groups.length) {
        out.push({
          kind: "appt-unmapped",
          label: a.name,
          detail: "Booking this will not count as rebooking for any recall, so patients keep being contacted after they have already booked.",
        });
      }
    });

    DATA.procedureGroups.forEach(function (g) {
      var noInterval = g.codes.filter(function (c) { return !DATA.intervals[c[0]]; });
      if (noInterval.length === g.codes.length && g.codes.length) {
        out.push({
          kind: "group-no-interval",
          label: g.name,
          detail: "No code in this group has a follow-up period, so no patient will ever come due for recall.",
        });
      }
      // A group no appointment type resolves can recall but never close.
      var resolvable = DATA.appointmentTypes.some(function (a) {
        return a.groups.indexOf(g.id) !== -1;
      });
      if (!resolvable && g.codes.length) {
        out.push({
          kind: "group-unresolvable",
          label: g.name,
          detail: "No appointment type is mapped to this group, so a recalled patient can never be marked as rebooked.",
        });
      }
    });

    if (PMS_UNFILED.cpt.length) {
      out.push({
        kind: "pms-cpt",
        label: PMS_UNFILED.cpt.length + " new CPT codes from the PMS",
        detail: "Synced but not in any procedure group, so campaigns cannot target them.",
      });
    }
    if (PMS_UNFILED.appointmentTypes.length) {
      out.push({
        kind: "pms-appt",
        label: PMS_UNFILED.appointmentTypes.length + " new appointment types from the PMS",
        detail: "Synced but not assigned to a service line.",
      });
    }

    return out;
  }

  /* ------------------------------------------------ link helpers */

  function lineById(id) {
    for (var i = 0; i < DATA.serviceLines.length; i++) {
      if (DATA.serviceLines[i].id === id) return DATA.serviceLines[i];
    }
    return null;
  }

  function apptById(id) {
    for (var i = 0; i < DATA.appointmentTypes.length; i++) {
      if (DATA.appointmentTypes[i].id === id) return DATA.appointmentTypes[i];
    }
    return null;
  }

  /* Master groups a line has linked. */
  function groupsOfLine(id) {
    var sl = lineById(id);
    if (!sl) return [];
    return sl.groups.map(groupById).filter(Boolean);
  }

  /* Master appointment types a line has linked. */
  function apptsOfLine(id) {
    var sl = lineById(id);
    if (!sl) return [];
    return sl.appts.map(apptById).filter(Boolean);
  }

  /* Which service lines link a given master, so the master module can warn
     before a change ripples outward. */
  function linesUsingGroup(gid) {
    return DATA.serviceLines.filter(function (sl) { return sl.groups.indexOf(gid) !== -1; });
  }

  function linesUsingAppt(aid) {
    return DATA.serviceLines.filter(function (sl) { return sl.appts.indexOf(aid) !== -1; });
  }

  /* Masters are shared, so they hold no specialty of their own: they inherit
     every specialty of every service line that links them. A group linked by
     both a Dermatology and a Pathology line belongs to both. */
  function specialtiesOfGroup(gid) {
    return dedupe(linesUsingGroup(gid).map(function (sl) { return sl.specialty; }));
  }

  function specialtiesOfAppt(aid) {
    return dedupe(linesUsingAppt(aid).map(function (sl) { return sl.specialty; }));
  }

  function dedupe(list) {
    var out = [];
    list.forEach(function (s) { if (out.indexOf(s) === -1) out.push(s); });
    return out;
  }

  /* A master with no linked service line has no specialty, so a specialty
     filter would hide it entirely. Keep those visible instead: they are
     exactly the ones needing attention. */
  function matchesSpecialty(specs, want) {
    if (want === "all") return true;
    if (!specs.length) return true;
    return specs.indexOf(want) !== -1;
  }

  /* Is a master code excluded in this service line? */
  function codeExcluded(lineId, gid, code) {
    var sl = lineById(lineId);
    if (!sl || !sl.exCodes[gid]) return false;
    return sl.exCodes[gid].indexOf(code) !== -1;
  }

  /* The codes of a group that are actually active in this line. */
  function activeCodes(lineId, gid) {
    var g = groupById(gid);
    if (!g) return [];
    return g.codes.filter(function (c) { return !codeExcluded(lineId, gid, c[0]); });
  }

  /* Include or exclude a master code locally, never touching the master. */
  function setCodeExcluded(lineId, gid, code, excluded) {
    var sl = lineById(lineId);
    if (!sl) return;
    if (!sl.exCodes[gid]) sl.exCodes[gid] = [];
    var i = sl.exCodes[gid].indexOf(code);
    if (excluded && i === -1) sl.exCodes[gid].push(code);
    if (!excluded && i !== -1) sl.exCodes[gid].splice(i, 1);
    if (!sl.exCodes[gid].length) delete sl.exCodes[gid];
  }

  function lineName(id) {
    for (var i = 0; i < DATA.serviceLines.length; i++) {
      if (DATA.serviceLines[i].id === id) return DATA.serviceLines[i].name;
    }
    return "Unassigned";
  }

  function groupById(id) {
    for (var i = 0; i < DATA.procedureGroups.length; i++) {
      if (DATA.procedureGroups[i].id === id) return DATA.procedureGroups[i];
    }
    return null;
  }

  /* Specialty is a property of the service line, so anything owned by a line
     reaches its specialty through that line. */
  function specialtyOfLine(lineId) {
    for (var i = 0; i < DATA.serviceLines.length; i++) {
      if (DATA.serviceLines[i].id === lineId) return DATA.serviceLines[i].specialty;
    }
    return "";
  }

  function specialties() {
    var seen = [];
    DATA.serviceLines.forEach(function (sl) {
      if (seen.indexOf(sl.specialty) === -1) seen.push(sl.specialty);
    });
    return seen;
  }

  /* Options for a specialty filter, with the current value preselected. */
  function specialtyOptions(selected) {
    return specialties().map(function (s) {
      return '<option value="' + esc(s) + '"' + (s === selected ? " selected" : "") + ">" +
             esc(s) + "</option>";
    }).join("");
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  /* Months to a readable phrase. */
  function monthsLabel(m) {
    if (!m) return "Not recalled";
    if (m === 12) return "1 year";
    if (m % 12 === 0) return m / 12 + " years";
    return m + " months";
  }

  function intervalLabel(days) {
    if (days === 0 || days === undefined) return "Not recalled";
    if (days % 365 === 0) return days / 365 + (days === 365 ? " year" : " years");
    if (days % 30 === 0) return days / 30 + " months";
    return days + " days";
  }

  /* Group the procedure groups or appointment types under their service line,
     which is the shape the master pane renders. */
  function bySeviceLine(items) {
    var out = [];
    DATA.serviceLines.forEach(function (sl) {
      var kids = items.filter(function (it) { return it.line === sl.id; });
      if (kids.length) out.push({ line: sl, items: kids });
    });
    var orphans = items.filter(function (it) {
      return !DATA.serviceLines.some(function (sl) { return sl.id === it.line; });
    });
    if (orphans.length) out.push({ line: { id: "", name: "Unassigned" }, items: orphans });
    return out;
  }

  /* --------------------------------------------------- master / detail */

  /* Renders the collapsible grouped list plus a detail pane, which is the
     pattern the Diagnosis Groups screen already uses. */
  function masterDetail(opts) {
    var host = document.querySelector(".ss-shell");
    if (!host) return;

    var state = { selected: opts.initial || null, collapsed: {} };

    function render() {
      var sections = opts.sections();
      if (!state.selected && sections.length && sections[0].items.length) {
        state.selected = sections[0].items[0].id;
      }

      var master = "";
      sections.forEach(function (sec) {
        var isCollapsed = !!state.collapsed[sec.line.id];
        master +=
          '<button type="button" class="ss-ghead' + (isCollapsed ? " is-collapsed" : "") +
          '" data-sec="' + esc(sec.line.id) + '">' +
          '<span class="ss-gcaret">&#9662;</span>' + esc(sec.line.name) +
          '<span class="ss-gcount">' + sec.items.length + "</span></button>";
        master += '<div class="ss-gitems"' + (isCollapsed ? " hidden" : "") + ">";
        sec.items.forEach(function (it) {
          master +=
            '<button type="button" class="ss-gitem' + (it.id === state.selected ? " is-active" : "") +
            '" data-item="' + esc(it.id) + '" title="' + esc(it.name) + '">' +
            esc(it.name) + "</button>";
        });
        master += "</div>";
      });
      if (!master) master = '<p class="ss-empty">Nothing configured yet.</p>';

      host.innerHTML =
        (opts.toolbar ? opts.toolbar() : "") +
        '<div class="ss-split">' +
        '<div class="ss-pane">' +
        '<div class="ss-pane-head"><h2>' + esc(opts.masterTitle) + "</h2>" +
        (opts.masterAction || "") + "</div>" +
        '<div class="ss-pane-body ss-glist">' + master + "</div>" +
        "</div>" +
        '<div class="ss-pane">' + opts.detail(state.selected) + "</div>" +
        "</div>" +
        (opts.modal ? opts.modal() : "");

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
          render();
        });
      });
      if (opts.afterRender) opts.afterRender(host, state, render);
    }

    render();
    return { render: render, state: state };
  }

  /* Modal open / close, shared by the Add dialogs. */
  function wireModal(host, openSelector) {
    var back = host.querySelector(".ss-modal-back");
    if (!back) return;
    function close() { back.hidden = true; }
    host.querySelectorAll(openSelector).forEach(function (b) {
      b.addEventListener("click", function () { back.hidden = false; });
    });
    host.querySelectorAll("[data-close]").forEach(function (b) {
      b.addEventListener("click", close);
    });
    back.addEventListener("click", function (e) { if (e.target === back) close(); });
  }

  window.CD = {
    DATA: DATA,
    PMS_UNFILED: PMS_UNFILED,
    PMS_CATALOGUE: PMS_CATALOGUE,
    unfiledCodes: unfiledCodes,
    gaps: gaps,
    lineById: lineById,
    apptById: apptById,
    groupsOfLine: groupsOfLine,
    apptsOfLine: apptsOfLine,
    linesUsingGroup: linesUsingGroup,
    linesUsingAppt: linesUsingAppt,
    specialtiesOfGroup: specialtiesOfGroup,
    specialtiesOfAppt: specialtiesOfAppt,
    matchesSpecialty: matchesSpecialty,
    codeExcluded: codeExcluded,
    activeCodes: activeCodes,
    setCodeExcluded: setCodeExcluded,
    lineName: lineName,
    groupById: groupById,
    specialtyOfLine: specialtyOfLine,
    specialties: specialties,
    specialtyOptions: specialtyOptions,
    esc: esc,
    intervalLabel: intervalLabel,
    monthsLabel: monthsLabel,
    bySeviceLine: bySeviceLine,
    masterDetail: masterDetail,
    wireModal: wireModal,
  };
})();
