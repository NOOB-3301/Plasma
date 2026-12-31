// The pages that are dumped and compared: [name, app, path, steps].
const as = (path) => `/api/test/start?as=ada&next=${encodeURIComponent(path)}`;
export const PAGES = [
  ...["article", "dashboard", "flex", "floats", "forms", "grid", "icons", "index", "lists", "positioned", "sticky", "tables", "text"].map((n) => [`static-${n}`, "static", `/${n}.html`, []]),
  ["static-sticky-scrolled", "static", "/sticky.html", [["scroll", 700]]],
  ["shop-login", "shop", "/login", []],
  ["shop-login-wrong", "shop", "/login", [["fill", "[name=email]", "ada@example.com"], ["fill", "[name=password]", "nope"], ["press", "Enter"], ["wait", "[role=alert]"]]],
  ["shop-orders", "shop", as("/orders"), [["wait", "tbody tr"]]],
  ["shop-orders-menu", "shop", as("/orders"), [["click", "tbody tr:nth-child(2) button"], ["wait", "[role=menu]"]]],
  ["shop-orders-delete", "shop", as("/orders"), [["click", "tbody tr:nth-child(3) button"], ["click", "[role=menuitem]:nth-child(2)"], ["wait", "dialog[open]"]]],
  ["shop-orders-sorted", "shop", as("/orders?status=paid&sort=-total&page=2"), [["wait", "tbody tr"]]],
  ["shop-order", "shop", as("/orders/1002"), [["wait", "tfoot"]]],
  ["shop-order-note", "shop", as("/orders/1002"), [["wait", "tfoot"], ["click", "label + button"], ["wait", "[role=dialog]"]]],
  ["shop-products", "shop", as("/products"), [["wait", "main li"]]],
  ["shop-product", "shop", as("/products/203"), [["wait", "dl"]]],
  ["shop-new-product", "shop", as("/products/new"), [["wait", "form"]]],
  ["shop-new-product-errors", "shop", as("/products/new"), [["click", "[type=submit]"], ["wait", "#name-error"]]],
  ["shop-dark", "shop", as("/orders"), [["wait", "tbody tr"], ["click", "[aria-pressed]"]]],
  ["next-home", "next", "/", []],
  ["next-orders", "next", "/orders", []],
  ["next-order", "next", "/orders/1003", [["wait", "main li"]]],
  ["next-feedback", "next", "/feedback", []],
];
