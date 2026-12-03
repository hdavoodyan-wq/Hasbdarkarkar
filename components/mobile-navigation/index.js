export function currentRoute(nav, pathname) {
  for (const a of nav.querySelectorAll("a[href]")) {
    if (new URL(a.href).pathname === pathname)
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
}
