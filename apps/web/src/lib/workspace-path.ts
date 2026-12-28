// Copyright (c) 2026 Janat Yasser. All rights reserved.

/**
 * URL prefix of the workspace a page belongs to: /projects/<id> or /demo. Taken from the URL, not
 * the loaded project, so links are right while the project is still loading.
 */
export function workspaceBase(pathname: string): string {
  return pathname.match(/^\/projects\/[^/]+/)?.[0] ?? "/demo";
}
