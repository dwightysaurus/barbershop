// Saves a file. Inside a Claude artifact preview it uses the host's
// download permission; on a normal website it uses a regular download link.
let hostDownloads = null;
try {
  window.claude?.use?.("downloads")?.then((d) => (hostDownloads = d)).catch(() => {});
} catch {
  /* not running inside Claude */
}

export async function saveFile(filename, blob) {
  if (hostDownloads) {
    await hostDownloads.save({ filename, data: blob });
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
