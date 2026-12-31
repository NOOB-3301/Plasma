// Runs in the page. Returns everything of FORMAT.md that a page can tell about itself.
() => {
  const PROPS = `display position float visibility opacity overflow-x overflow-y z-index box-sizing font-family font-size font-weight font-style line-height letter-spacing
    text-align text-transform text-decoration-line white-space-collapse text-wrap-mode color background-color margin-top margin-right margin-bottom margin-left
    padding-top padding-right padding-bottom padding-left border-top-width border-right-width border-bottom-width border-left-width border-top-color border-top-left-radius
    flex-direction flex-wrap flex-grow flex-shrink flex-basis justify-content align-items row-gap column-gap grid-template-columns transform pointer-events cursor`.split(/\s+/);
  const ROLES = new Set("button link textbox searchbox combobox listbox option checkbox radio switch slider spinbutton tab menuitem menuitemcheckbox menuitemradio treeitem".split(" "));
  const round = (n) => Math.round(n * 100) / 100;
  const styles = [], known = new Map(), paths = new Map();
  const styleOf = (el) => {
    const css = getComputedStyle(el), set = {};
    for (const p of PROPS) set[p] = css.getPropertyValue(p);
    const key = JSON.stringify(set);
    if (!known.has(key)) { known.set(key, styles.length); styles.push(set); }
    return known.get(key);
  };
  const all = [...document.querySelectorAll("*")];
  for (const el of all) {
    const up = el.parentElement;
    paths.set(el, up ? `${paths.get(up)}/${[...up.children].indexOf(el)}`.replace(/^\//, "") : "");
  }
  const hitOf = (el, r) => {
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return "outside";
    const at = document.elementFromPoint(x, y);
    if (!at) return "none";
    if (el.contains(at)) return "self";
    if ([...(el.labels ?? [])].some((l) => l.contains(at))) return "label";
    return paths.get(at);
  };
  const elements = all.map((el) => {
    const boxed = el.getClientRects().length > 0, r = el.getBoundingClientRect(), tag = el.localName;
    const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(" ").replace(/\s+/g, " ").trim();
    const out = { path: paths.get(el), tag };
    if (el.id) out.id = el.id;
    out.rect = boxed ? [r.x, r.y, r.width, r.height].map(round) : null;
    if (text && tag !== "script" && tag !== "style") out.text = text;
    if ((tag === "input" && el.type !== "password") || tag === "textarea" || tag === "select") out.value = el.value;
    if (boxed) out.style = styleOf(el);
    const live = tag === "input" ? el.type !== "hidden" : el.matches("a[href], button, select, textarea, summary, [tabindex]") || ROLES.has(el.getAttribute("role"));
    if (boxed && live) out.hit = hitOf(el, r);
    return out;
  });
  const root = document.documentElement;
  return { url: location.pathname + location.search + location.hash, title: document.title, viewport: [innerWidth, innerHeight], page: [root.scrollWidth, root.scrollHeight], scroll: [round(scrollX), round(scrollY)], styles, elements };
}
