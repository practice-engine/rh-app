/* Shared chrome for the System Settings module.

   Each page sets window.SS_TAB to its own id, then this script renders the
   sidebar, topbar and the grouped tab bar so every page stays identical. */
(function () {
  "use strict";

  /* The five groups replacing the old flat tab strip. "existing" marks a tab
     that is already built elsewhere in the real app, so this prototype shows a
     placeholder rather than a second implementation. */
  var GROUPS = [
    {
      id: "users",
      label: "Users",
      // One section of content, so no second tab row.
      tabs: [{ id: "user-management", label: "Users", existing: true }],
    },
    {
      id: "clinical",
      label: "Clinical Data",
      /* Service lines, procedure groups and appointment types were three
         near-identical screens for one task, so they are now one. The master
         tabs remain for bulk editing across service lines. */
      tabs: [
        { id: "diagnosis-groups", label: "Diagnosis Groups", existing: true },
        { id: "clinical", label: "Service Lines" },
        { id: "procedure-groups", label: "Procedure Groups" },
        { id: "appointment-types", label: "Appointment Types" },
      ],
    },
    {
      id: "content",
      label: "Content",
      tabs: [
        { id: "email-templates", label: "Global Email Templates", existing: true },
        { id: "sms-templates", label: "Global SMS Templates", existing: true },
        { id: "campaign-images", label: "Campaign Images", existing: true },
      ],
    },
    {
      id: "ai-agent",
      label: "AI Agent",
      /* The three sub-tabs the application already has. RCM Agent is rebuilt
         here so practice assignment can be added to the existing form. */
      tabs: [
        { id: "ai-agent", label: "Basic", existing: true },
        { id: "agent-appointment-types", label: "Appointment Types", existing: true },
        { id: "rcm-agent", label: "RCM Agent" },
      ],
    },
    {
      id: "contact-data",
      label: "Contact Data",
      tabs: [
        { id: "internal-patients", label: "Internal Patients", existing: true },
        { id: "invalid-contacts", label: "Invalid Contacts", existing: true },
      ],
    },
  ];

  var TAB = window.SS_TAB || "";

  function findGroup() {
    for (var i = 0; i < GROUPS.length; i++) {
      for (var j = 0; j < GROUPS[i].tabs.length; j++) {
        if (GROUPS[i].tabs[j].id === TAB) return GROUPS[i];
      }
    }
    return GROUPS[0];
  }
  var GROUP = findGroup();

  /* ----------------------------------------------------------- sidebar */

  var NAV = [
    { icon: "&#9638;", label: "Dashboard" },
    { icon: "&#128227;", label: "Campaigns", href: "../campaign-overview.html" },
    { icon: "&#128101;", label: "Patients" },
    {
      icon: "&#128222;", label: "Outreach &amp; Calls", key: "outreach",
      items: [
        ["Call Analysis", null],
        ["Contact Log", null],
        ["Outreach Report", "../outreach-report.html"],
        ["Inbound Agent Report", "../agent-activity-report.html"],
        ["Opt-Out Report", null],
        ["Invalid Contact Data", null],
      ],
    },
    {
      icon: "&#128200;", label: "Performance", key: "performance",
      items: [
        ["Reactivation Summary", null],
        ["Reactivation Age", null],
        ["Campaign Aging", null],
        ["Performance Report", null],
        ["Patient Survey Report", null],
      ],
    },
    {
      icon: "&#128197;", label: "Appointments", key: "appointments",
      items: [
        ["Appointment Report", null],
        ["Appointment Aging", null],
        ["Schedule Utilization", null],
      ],
    },
    {
      icon: "&#36;", label: "Financials", key: "financials",
      items: [["Billing", null], ["Lost Revenue", null], ["Revenue Details", null]],
    },
    {
      icon: "&#9881;", label: "Settings", key: "settings",
      items: [["Practice Settings", null], ["System Settings", "user-management.html"]],
    },
  ];

  function sidebarHtml() {
    var out =
      '<aside class="sidebar">' +
      '<div class="logo">Recall <span>Health</span><span class="pin">&#128204;</span></div>' +
      "<nav>";

    NAV.forEach(function (sec) {
      // The Settings section stays open here, since this page lives inside it.
      var open = sec.key === "settings";
      var cls = "nav-item";
      if (sec.items) cls += " has-sub";
      if (open) cls += " is-open";
      out +=
        '<a class="' + cls + '" href="' + (sec.href || "#") + '">' +
        '<span class="icon">' + sec.icon + "</span>" + sec.label +
        (sec.items ? '<span class="caret">&#9662;</span>' : "") +
        "</a>";
      if (sec.items) {
        out += '<div class="nav-sub"' + (open ? "" : " hidden") + ">";
        sec.items.forEach(function (it) {
          var active = it[0] === "System Settings" ? ' class="active"' : "";
          out += '<a href="' + (it[1] || "#") + '"' + active + ">" + it[0] + "</a>";
        });
        out += "</div>";
      }
    });

    return out + "</nav></aside>";
  }

  function topbarHtml() {
    return (
      '<header class="topbar">' +
      "<div></div>" +
      '<div class="topbar-right">' +
      '<a class="btn-create" href="../campaign-builder/step-1-campaign-type.html">+ Create Campaign</a>' +
      '<div class="user">' +
      '<div class="user-info">' +
      '<div class="user-name">Shweta Singh</div>' +
      '<div class="user-role">Global Admin</div>' +
      "</div>" +
      '<div class="avatar">&#129489;&#8205;&#9877;&#65039;</div>' +
      "</div>" +
      '<a class="power" href="../campaign-overview.html" title="Sign out">&#9211;</a>' +
      "</div></header>"
    );
  }

  /* Two levels: the group row, then that group's tabs. A group with a single
     tab of the same name needs no second row. */
  function tabsHtml() {
    var out = '<div class="ss-groups">';
    GROUPS.forEach(function (g) {
      var href = g.tabs[0].id + ".html";
      out +=
        '<a class="ss-group' + (g.id === GROUP.id ? " is-active" : "") + '" href="' + href + '">' +
        g.label + "</a>";
    });
    out += "</div>";

    var single = GROUP.tabs.length === 1 && GROUP.tabs[0].label === GROUP.label;
    if (!single) {
      out += '<div class="ss-tabs">';
      GROUP.tabs.forEach(function (t) {
        out +=
          '<a class="ss-tab' + (t.id === TAB ? " is-active" : "") + '" href="' + t.id + '.html">' +
          t.label + "</a>";
      });
      out += "</div>";
    }
    return out;
  }

  function mount() {
    var shell = document.querySelector(".ss-shell");
    if (!shell) return;

    var layout = document.createElement("div");
    layout.className = "app";
    layout.innerHTML =
      sidebarHtml() +
      '<div class="main">' +
      topbarHtml() +
      '<div class="content">' +
      '<h1 class="page-title">SYSTEM SETTINGS</h1>' +
      tabsHtml() +
      '<div class="ss-body"></div>' +
      "</div></div>";

    document.body.insertBefore(layout, shell);
    layout.querySelector(".ss-body").appendChild(shell);

    wireSidebar();
  }

  function wireSidebar() {
    var nav = document.querySelector(".sidebar nav");
    if (!nav) return;
    nav.addEventListener("click", function (e) {
      var item = e.target.closest(".nav-item.has-sub");
      if (!item) return;
      e.preventDefault();
      var sub = item.nextElementSibling;
      if (!sub || !sub.classList.contains("nav-sub")) return;
      var open = sub.hidden;
      sub.hidden = !open;
      item.classList.toggle("is-open", open);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }

  window.SS = { GROUPS: GROUPS };
})();
