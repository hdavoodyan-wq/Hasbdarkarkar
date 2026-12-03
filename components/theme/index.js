export function theme(root, mode) {
  if (!["light", "dark", "system"].includes(mode))
    throw new Error("Invalid theme");
  root.style.colorScheme = mode === "system" ? "light dark" : mode;
  root.dataset.theme = mode;
}
