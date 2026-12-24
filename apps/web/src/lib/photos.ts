// Copyright (c) 2026 Janat Yasser. All rights reserved.
/**
 * Curated Unsplash photography (free to use under the Unsplash License; credit is given anyway).
 * Images are served straight from the Unsplash CDN with on-the-fly resizing.
 */
export interface PhotoInfo {
  id: string;
  alt: string;
  author: string;
  /** Dominant colour, used as the placeholder while loading. */
  tone: string;
  /** Natural aspect ratio (w/h). */
  ratio: number;
}

const p = (id: string, alt: string, author: string, tone: string, ratio = 1.5): PhotoInfo => ({ id, alt, author, tone, ratio });

export const PHOTOS = {
  robotCarCase: p("photo-1643199329419-1e46bbacf76c", "A small robot car next to a metal case", "RUT MIIT", "#7fa0c4"),
  robotHand: p("photo-1531746790731-6c087fecd65a", "Close-up of a white robotic hand", "Franck V.", "#e6e6e6", 1.39),
  pepper: p("photo-1485827404703-89b55fcc595e", "A white humanoid robot looking at the camera", "Alex Knight", "#8a6a4f"),
  arduinoUno: p("photo-1553406830-ef2513450d76", "Close-up of an Arduino Uno", "Harrison Broadbent", "#1e5f7a", 1.78),
  breadboard: p("photo-1775457480933-a9ca6953ef69", "A breadboard full of components and wires", "Moe Salih", "#51606b"),
} satisfies Record<string, PhotoInfo>;

export type PhotoKey = keyof typeof PHOTOS;

/** Unsplash CDN URL, cropped to the requested size. */
export function unsplash(id: string, w: number, h?: number, q = 78): string {
  const size = h ? `&h=${h}&fit=crop&crop=entropy` : "&fit=max";
  return `https://images.unsplash.com/${id}?auto=format&w=${w}${size}&q=${q}`;
}

export function srcSet(id: string, widths = [480, 800, 1200, 1800, 2400]): string {
  return widths.map((w) => `${unsplash(id, w)} ${w}w`).join(", ");
}
