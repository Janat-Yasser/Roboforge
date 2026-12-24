// Copyright (c) 2026 Janat Yasser. All rights reserved.
import type { BeforeMount } from "@monaco-editor/react";

/** Editor themes that share the workspace's slate instead of Monaco's grey. */
export const defineEditorThemes: BeforeMount = (monaco) => {
  monaco.editor.defineTheme("roboforge-dark", {
    base: "vs-dark",
    inherit: true,
    rules: [],
    colors: { "editor.background": "#0b1319", "editor.lineHighlightBackground": "#14212a", "editorLineNumber.foreground": "#4a6172", "editorGutter.background": "#0b1319", "editorIndentGuide.background1": "#1a2934", "editor.selectionBackground": "#324757" },
  });
  monaco.editor.defineTheme("roboforge-light", {
    base: "vs",
    inherit: true,
    rules: [],
    colors: { "editor.background": "#eff3f5", "editor.lineHighlightBackground": "#e4eaee", "editorLineNumber.foreground": "#8a9ca8", "editorGutter.background": "#eff3f5", "editor.selectionBackground": "#b9c7d0" },
  });
};
export const editorTheme = (resolved: string | undefined) => (resolved === "light" ? "roboforge-light" : "roboforge-dark");
