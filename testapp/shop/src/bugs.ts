// Planted bugs, one at a time, chosen by the `bug` cookie. See testapp/bugs.
const active = document.cookie.match(/(?:^|; )bug=([^;]*)/)?.[1] ?? "";
export const bug = (id: string) => active === id;
