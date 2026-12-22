export function clearLegacyDemoData() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("intervueai:")) localStorage.removeItem(key)
  }
}
