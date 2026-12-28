// Copyright (c) 2026 Janat Yasser. All rights reserved.
/** Starts a download of text made in the browser. */
export function downloadText(filename: string, text: string, type = "text/plain"): void {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
