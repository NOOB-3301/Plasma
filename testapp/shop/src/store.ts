import { create } from "zustand";
import { bug } from "./bugs.ts";
type Theme = "light" | "dark";
interface Ui { toast: { id: number; text: string } | null; show(text: string): void; hide(): void; theme: Theme; toggleTheme(): void }
export const useUi = create<Ui>((set, get) => ({
  toast: null,
  show: (text) => { if (!bug("no-toast")) set({ toast: { id: (get().toast?.id ?? 0) + 1, text } }); },
  hide: () => set({ toast: null }),
  theme: localStorage.getItem("theme") === "dark" ? "dark" : "light",
  toggleTheme: () => {
    const theme = get().theme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
    set({ theme });
  },
}));
