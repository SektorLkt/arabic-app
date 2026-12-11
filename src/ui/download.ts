/** Offer a text file to the user (backup, reports). */
export function downloadText(name: string, text: string): void {
  const url = globalThis.URL?.createObjectURL?.(new Blob([text], { type: 'application/json' }));
  if (!url) return;
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
