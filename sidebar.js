/* Sidebar section expand / collapse.

   Sections render collapsed, except the one holding the current page's entry,
   which the page markup leaves open. Clicking a section header toggles it. */
(function () {
  "use strict";

  var nav = document.querySelector(".sidebar nav");
  if (!nav) return;

  nav.addEventListener("click", function (e) {
    var item = e.target.closest(".nav-item.has-sub");
    if (!item) return;

    // These headers only open a section, so never follow the placeholder href.
    e.preventDefault();

    var sub = item.nextElementSibling;
    if (!sub || !sub.classList.contains("nav-sub")) return;

    var open = sub.hidden;
    sub.hidden = !open;
    item.classList.toggle("is-open", open);
  });
})();
