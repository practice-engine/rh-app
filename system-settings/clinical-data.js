/* Procedure group configuration.

   The PMS is the system of record for CPT codes: those sync in and are
   read-only here. What Recall Health owns is the structure placed over them.

     Procedure Group (per specialty)
       CPT codes, each with a follow-up interval and the patient-friendly
       descriptions the RCM agent reads out.

   A campaign asks "who had this procedure and is due again". That needs the
   codes that count as the procedure and the interval that makes a patient
   due. Both live on the group. */
(function () {
  "use strict";

  /* ------------------------------------------------------------- data */

  var DATA = {
    /* Each group owns its CPT codes and names the specialty it belongs to.
       The specialty drives the rail grouping and the filter above it. */
    procedureGroups: [
      { id: "pg-neurotoxin", name: "Neurotoxin", specialty: "Dermatology",
        codes: [
          ["J0585", "Botox (onabotulinumtoxinA), per unit"],
          ["J0586", "Dysport (abobotulinumtoxinA), per unit"],
          ["J0587", "Myobloc (rimabotulinumtoxinB), per unit"],
          ["J0588", "Xeomin (incobotulinumtoxinA), per unit"],
        ] },
      { id: "pg-filler", name: "Dermal Fillers", specialty: "Dermatology",
        codes: [
          ["Q2026", "Radiesse injection, 0.1 ml"],
          ["Q2028", "Sculptra injection, 0.5 mg"],
          ["11950", "Subcutaneous injection of filling material, 1 cc or less"],
        ] },
      { id: "pg-biopsy", name: "Skin Biopsy", specialty: "Dermatology",
        codes: [
          ["11102", "Tangential biopsy of skin, single lesion"],
          ["11104", "Punch biopsy of skin, single lesion"],
          ["11106", "Incisional biopsy of skin, single lesion"],
        ] },
      { id: "pg-destruction", name: "Lesion Destruction", specialty: "Dermatology",
        codes: [
          ["17000", "Destruction of premalignant lesion, first lesion"],
          ["17003", "Destruction of premalignant lesions, 2 to 14"],
          ["17110", "Destruction of benign lesions, up to 14"],
        ] },
      { id: "pg-excision", name: "Excisions", specialty: "Dermatology",
        codes: [
          ["11402", "Excision, benign lesion, trunk/arm/leg, 1.1 to 2.0 cm"],
          ["11602", "Excision, malignant lesion, trunk/arm/leg, 1.1 to 2.0 cm"],
        ] },
      { id: "pg-mohs", name: "Mohs Stages", specialty: "Dermatology",
        codes: [
          ["17311", "Mohs surgery, first stage, head/neck/hands/feet"],
          ["17312", "Mohs surgery, each additional stage"],
          ["17313", "Mohs surgery, first stage, trunk/arms/legs"],
          // Also in Skin Biopsy: a Mohs workup recalls the biopsy that led
          // to it, so the same code earns its place in both groups.
          ["11102", "Tangential biopsy of skin, single lesion"],
        ] },
      { id: "pg-path", name: "Pathology Reads", specialty: "Pathology",
        codes: [
          ["88305", "Level IV surgical pathology, gross and microscopic"],
          ["88304", "Level III surgical pathology, gross and microscopic"],
        ] },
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

    /* Patient-friendly wording the RCM agent speaks instead of the raw CPT
       description, keyed by code. Seeded for a few codes only: everything
       else falls back to the PMS description, which is the documented
       behaviour. */
    friendly: {
      J0585: {
        short: "Botox treatment",
        long: "An injection that relaxes specific muscles to smooth lines and wrinkles. The effect is temporary and usually lasts three to four months.",
      },
      11102: {
        short: "Small skin sample taken",
        long: "Your provider removed a thin layer of skin so it could be examined under a microscope. This is a routine way to find out what a spot or growth is.",
      },
      17311: {
        short: "Mohs skin cancer surgery, first stage",
        long: "A precise surgery that removes skin cancer one thin layer at a time. Each layer is checked under a microscope straight away, so only the affected tissue is taken.",
      },
    },
  };

  /* Codes the PMS has sent that nobody has filed into a group yet. These are
     the gaps that silently break campaigns, so the UI surfaces them rather
     than leaving them to be discovered when a recall misfires. */
  var PMS_UNFILED = {
    cpt: [
      ["J0775", "Collagenase, clostridium histolyticum, 0.01 mg"],
      ["15823", "Blepharoplasty, upper eyelid with excessive skin"],
      ["17380", "Electrolysis epilation, each 30 minutes"],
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

  /* Specialties offered in the filter and on the add/rename dialog. Kept as a
     fixed list rather than derived from the groups, so a specialty with no
     groups yet can still be chosen. */
  var SPECIALTIES = ["Dermatology", "Pathology", "Audiology"];

  /* --------------------------------------------------------- helpers */

  function esc(s) {
    return String(s === undefined || s === null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function groupById(id) {
    for (var i = 0; i < DATA.procedureGroups.length; i++) {
      if (DATA.procedureGroups[i].id === id) return DATA.procedureGroups[i];
    }
    return null;
  }

  /* Codes not yet in any procedure group. */
  function unfiledCodes() {
    var filed = {};
    DATA.procedureGroups.forEach(function (g) {
      g.codes.forEach(function (c) { filed[c[0]] = true; });
    });
    return PMS_CATALOGUE.filter(function (c) { return !filed[c[0]]; });
  }

  /* Every group holding this code. A code may be filed into several
     groups: a biopsy code counts toward both a Skin Biopsy recall and a
     Mohs workup, and each group recalls it on its own terms. */
  function groupsHolding(code) {
    return DATA.procedureGroups.filter(function (g) {
      return g.codes.some(function (c) { return c[0] === code; });
    });
  }

  function specialties() {
    return SPECIALTIES.slice();
  }

  function specialtyOptions(selected) {
    return SPECIALTIES.map(function (s) {
      return '<option value="' + esc(s) + '"' +
        (s === selected ? " selected" : "") + ">" + esc(s) + "</option>";
    }).join("");
  }

  /* Groups under their specialty, which is the shape the rail renders. */
  function bySpecialty(items) {
    var out = [];
    SPECIALTIES.forEach(function (sp) {
      var kids = items.filter(function (it) { return it.specialty === sp; });
      if (kids.length) out.push({ key: sp, name: sp, items: kids });
    });
    var orphans = items.filter(function (it) {
      return SPECIALTIES.indexOf(it.specialty) === -1;
    });
    if (orphans.length) out.push({ key: "", name: "Unassigned", items: orphans });
    return out;
  }

  function monthsLabel(m) {
    if (!m) return "Not recalled";
    if (m === 12) return "1 year";
    if (m % 12 === 0) return m / 12 + " years";
    return m + " months";
  }

  /* Patient-friendly wording for a code, or empty strings when none is
     mapped. The agent falls back to the PMS description in that case. */
  function friendlyFor(code) {
    var f = DATA.friendly[code];
    return { short: (f && f.short) || "", long: (f && f.long) || "" };
  }

  /* Follow-up period in whole months. 0 means the code is never recalled,
     which is a real choice rather than a missing value. */
  function intervalOf(code) {
    var m = DATA.intervals[code];
    return m === undefined ? 0 : m;
  }

  function setInterval_(code, months) {
    var n = parseInt(months, 10);
    DATA.intervals[code] = isNaN(n) || n < 0 ? 0 : n;
  }

  function setFriendly(code, field, value) {
    var f = DATA.friendly[code];
    if (!f) f = DATA.friendly[code] = { short: "", long: "" };
    f[field] = value;
  }

  /* Everything a campaign needs that is not yet configured. Each entry names
     the concrete consequence, since "unmapped" on its own means nothing to
     someone deciding whether to care. */
  function gaps() {
    var out = [];

    DATA.procedureGroups.forEach(function (g) {
      var noInterval = g.codes.filter(function (c) { return !DATA.intervals[c[0]]; });
      if (noInterval.length === g.codes.length && g.codes.length) {
        out.push({
          kind: "group-no-interval",
          label: g.name,
          detail: "No code in this group has a follow-up period, so no patient will ever come due for recall.",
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

    return out;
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
    SPECIALTIES: SPECIALTIES,
    unfiledCodes: unfiledCodes,
    gaps: gaps,
    groupById: groupById,
    groupsHolding: groupsHolding,
    specialties: specialties,
    specialtyOptions: specialtyOptions,
    bySpecialty: bySpecialty,
    friendlyFor: friendlyFor,
    setFriendly: setFriendly,
    esc: esc,
    monthsLabel: monthsLabel,
    intervalOf: intervalOf,
    setInterval: setInterval_,
    wireModal: wireModal,
  };
})();
