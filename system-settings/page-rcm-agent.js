/* AI Agent > RCM Agent.

   The existing application form, with one addition: a Practices multiselect
   that includes or excludes the practices this agent answers for. Everything
   else matches the live screen field for field. */
(function () {
  "use strict";

  var D = window.AD;
  if (!D) return;

  var host = document.querySelector(".ss-shell");
  if (!host) return;

  var A = D.DATA.agent;

  var state = { open: false, q: "" };

  function info(title) {
    return '<span class="rc-i" title="' + D.esc(title) + '">i</span>';
  }

  function req() { return '<span class="rc-req">*</span>'; }

  function field(label, tip, control, required) {
    return (
      '<div class="rc-field">' +
      '<label class="rc-label">' + label +
      (tip ? " " + info(tip) : "") +
      (required ? " " + req() : "") + "</label>" +
      control + "</div>"
    );
  }

  function input(id, value, extra) {
    return '<input class="rc-input" id="' + id + '" type="text" value="' +
           D.esc(value) + '"' + (extra || "") + " />";
  }

  function select(id, value, options, disabled) {
    return (
      '<div class="rc-select-wrap' + (disabled ? " is-disabled" : "") + '">' +
      '<select class="rc-select" id="' + id + '"' + (disabled ? " disabled" : "") + ">" +
      options.map(function (o) {
        return '<option' + (o === value ? " selected" : "") + ">" + D.esc(o) + "</option>";
      }).join("") +
      "</select></div>"
    );
  }

  function toggle(id, on, label) {
    return (
      '<div class="rc-toggle-row">' +
      '<span class="rc-label">' + label + "</span>" +
      '<button type="button" class="rc-switch' + (on ? " is-on" : "") +
      '" data-toggle="' + id + '" role="switch" aria-checked="' + (on ? "true" : "false") +
      '"><span class="rc-knob"></span></button></div>'
    );
  }

  /* ------------------------------------------------- practices dropdown */

  /* The new control. A chip field that opens a searchable, checkable list,
     so practices can be included or excluded without leaving the form. */
  function practices() {
    var chosen = A.practices;
    var chips = chosen.length
      ? chosen.map(function (pid) {
          var p = D.practiceById(pid);
          if (!p) return "";
          return (
            '<span class="rc-chip">' + D.esc(p.name) +
            '<button type="button" class="rc-chip-x" data-remove="' + p.id +
            '" title="Exclude ' + D.esc(p.name) + '">&#10005;</button></span>'
          );
        }).join("")
      : '<span class="rc-ph">No practices selected</span>';

    return (
      '<div class="rc-ms' + (state.open ? " is-open" : "") + '">' +
      '<div class="rc-ms-field" data-ms-toggle role="button" tabindex="0">' +
      '<span class="rc-chips">' + chips + "</span>" +
      (chosen.length
        ? '<button type="button" class="rc-ms-clear" data-clear title="Clear all">&#10005;</button>'
        : "") +
      '<span class="rc-ms-caret"></span>' +
      "</div>" +
      (state.open ? panel(chosen) : "") +
      "</div>"
    );
  }

  function panel(chosen) {
    var q = state.q.toLowerCase();
    // Name only: specialty is no longer shown, so matching on it would
    // filter rows for a reason the user cannot see.
    var list = D.DATA.practices.filter(function (p) {
      if (!q) return true;
      return p.name.toLowerCase().indexOf(q) !== -1;
    });
    var allOn = list.length && list.every(function (p) {
      return chosen.indexOf(p.id) !== -1;
    });

    return (
      '<div class="rc-ms-panel">' +
      '<div class="rc-ms-search">' +
      '<input type="text" id="rc-q" placeholder="Search practices" value="' +
      D.esc(state.q) + '" autocomplete="off" /></div>' +
      (list.length
        ? '<button type="button" class="rc-ms-all" data-all="' + (allOn ? "off" : "on") + '">' +
          (allOn ? "Exclude all" + (q ? " shown" : "") : "Include all" + (q ? " shown" : "")) +
          "</button>" +
          '<div class="rc-ms-list">' +
          list.map(function (p) {
            var on = chosen.indexOf(p.id) !== -1;
            return (
              '<label class="rc-opt' + (on ? " is-on" : "") + '">' +
              '<input type="checkbox" data-pick="' + p.id + '"' + (on ? " checked" : "") + " />" +
              '<span class="rc-box">' + (on ? "&#10003;" : "") + "</span>" +
              '<span class="rc-opt-name">' + D.esc(p.name) +
              (p.active ? "" : ' <span class="ss-tag">inactive</span>') + "</span>" +
              "</label>"
            );
          }).join("") +
          "</div>"
        : '<p class="rc-empty">No practices match.</p>') +
      '<div class="rc-ms-foot"><span>' + chosen.length + " of " +
      D.DATA.practices.length + " included</span>" +
      '<button type="button" class="ss-link" data-ms-done>Done</button></div>' +
      "</div>"
    );
  }

  /* --------------------------------------------------------------- form */

  function render() {
    host.innerHTML =
      '<div class="rc-wrap">' +

      // Two toggles across the top, as on the live screen.
      '<div class="rc-grid rc-toggles">' +
      toggle("voiceEnabled", A.voiceEnabled, "Enable Voice") +
      toggle("recording", A.recording, "Enable Call Recording") +
      "</div>" +

      '<div class="rc-grid">' +
      field("Receptionist Name", "Name the agent gives when it answers.",
            input("rc-name", A.name), true) +
      field("Gender", "Set by the chosen voice.",
            select("rc-gender", A.gender, ["Female", "Male"], true)) +

      field("Daily Call Limit", "Maximum outbound calls per day.",
            input("rc-limit", String(A.dailyLimit)), true) +
      field("Speaking Speed", "How fast the agent talks.",
            select("rc-speed", A.speakingSpeed, ["Slow", "Normal", "Fast"]), true) +

      field("TTS Provider", "Text to speech engine.",
            select("rc-tts", A.tts, ["Cartesia", "ElevenLabs", "PlayHT"]), true) +
      field("Voice ID", "The voice and its supported languages.",
            select("rc-voice", A.voiceId, [A.voiceId,
              "Atlas (English, Spanish)", "Lumen (English)"]), true) +

      field("Language", "Languages the agent will speak.",
            '<div class="rc-taginput"><span class="rc-chip">' +
            D.esc(A.languages[0]) + '<button type="button" class="rc-chip-x">&#10005;</button>' +
            '</span><span class="rc-ms-caret"></span></div>', true) +
      field("Twilio Number", "", input("rc-twilio", A.twilio), true) +

      field("Forwarding Number", "", input("rc-fwd", A.forwarding), true) +
      // The new control, in the second column beside Forwarding Number.
      field("Practices", "Practices this agent answers for. " +
            "Calls to excluded practices are not handled by this agent.",
            practices(), true) +
      "</div>" +

      '<div class="rc-foot">' +
      '<button type="button" class="ss-btn ghost" data-cancel>Cancel</button>' +
      '<button type="button" class="ss-btn" data-save>Save Changes</button>' +
      "</div></div>";

    wire();
    if (state.open) {
      var f = host.querySelector("#rc-q");
      if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
      revealPanel();
    }
  }

  /* The page scroller clips, so bring the whole panel into view when it
     opens low on the page. */
  function revealPanel() {
    var panel = host.querySelector(".rc-ms-panel");
    var scroller = host.closest(".content");
    if (!panel || !scroller) return;
    var p = panel.getBoundingClientRect();
    var s = scroller.getBoundingClientRect();
    var over = p.bottom - s.bottom + 16;
    if (over > 0) scroller.scrollTop += over;
  }

  function wire() {
    host.querySelectorAll("[data-toggle]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-toggle");
        A[k] = !A[k];
        render();
      });
    });

    var t = host.querySelector("[data-ms-toggle]");
    if (t) {
      t.addEventListener("click", function (e) {
        if (e.target.closest("[data-remove]") || e.target.closest("[data-clear]")) return;
        state.open = !state.open;
        state.q = "";
        render();
      });
      t.addEventListener("keydown", function (e) {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        state.open = !state.open;
        state.q = "";
        render();
      });
    }

    var q = host.querySelector("#rc-q");
    if (q) q.addEventListener("input", function () {
      state.q = q.value;
      render();
    });

    host.querySelectorAll("[data-pick]").forEach(function (box) {
      box.addEventListener("change", function () {
        var id = box.getAttribute("data-pick");
        var i = A.practices.indexOf(id);
        if (box.checked && i === -1) A.practices.push(id);
        if (!box.checked && i !== -1) A.practices.splice(i, 1);
        render();
      });
    });

    var all = host.querySelector("[data-all]");
    if (all) all.addEventListener("click", function () {
      var on = all.getAttribute("data-all") === "on";
      var qq = state.q.toLowerCase();
      D.DATA.practices.forEach(function (p) {
        if (qq && p.name.toLowerCase().indexOf(qq) === -1) return;
        var i = A.practices.indexOf(p.id);
        if (on && i === -1) A.practices.push(p.id);
        if (!on && i !== -1) A.practices.splice(i, 1);
      });
      render();
    });

    host.querySelectorAll("[data-remove]").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var i = A.practices.indexOf(b.getAttribute("data-remove"));
        if (i !== -1) A.practices.splice(i, 1);
        render();
      });
    });

    var clear = host.querySelector("[data-clear]");
    if (clear) clear.addEventListener("click", function (e) {
      e.stopPropagation();
      A.practices = [];
      render();
    });

    var done = host.querySelector("[data-ms-done]");
    if (done) done.addEventListener("click", function () {
      state.open = false;
      render();
    });

    if (state.open) document.addEventListener("click", onOutside, true);
    else document.removeEventListener("click", onOutside, true);
  }

  function onOutside(e) {
    if (!state.open) return;
    if (e.target.closest(".rc-ms")) return;
    state.open = false;
    render();
  }

  render();
})();
