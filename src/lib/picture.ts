/** Turns a drawing on the page into a PNG that can be copied or shared. */

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Whether a CSS unicode-range covers any of the characters. */
export function rangeCovers(range: string, characters: number[]): boolean {
  if (!range) return true;
  return range.split(",").some((part) => {
    const [from = "", to = from] = part.trim().replace(/^U\+/i, "").split("-");
    const low = parseInt(from.replace(/\?/g, "0"), 16);
    const high = parseInt(to.replace(/\?/g, "f"), 16);
    return characters.some((c) => c >= low && c <= high);
  });
}

/**
 * A picture can't reach the page's fonts, so the ones its text uses travel
 * inside it.
 */
async function fontsFor(svg: SVGSVGElement): Promise<string> {
  const used = new Map<string, Set<number>>();
  for (const text of svg.querySelectorAll("text")) {
    const family = text.getAttribute("font-family")!.split(",")[0]!.replace(/["']/g, "").trim();
    const set = used.get(family) ?? new Set();
    for (const c of text.textContent ?? "") set.add(c.codePointAt(0)!);
    used.set(family, set);
  }
  const wanted: Promise<string>[] = [];
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const face = rule.style;
      const family = face.getPropertyValue("font-family").replace(/["']/g, "").trim();
      const characters = used.get(family);
      if (!characters || !rangeCovers(face.getPropertyValue("unicode-range"), [...characters])) continue;
      const url = /url\("?([^")]+)"?\)/.exec(face.getPropertyValue("src"))?.[1];
      if (!url) continue;
      wanted.push((async () => {
        const data = await toDataUrl(await (await fetch(new URL(url, sheet.href ?? location.href))).blob());
        const of = (name: string) => face.getPropertyValue(name) || "normal";
        return `@font-face{font-family:"${family}";font-weight:${of("font-weight")};font-stretch:${of("font-stretch")};src:url(${data}) format("woff2")}`;
      })());
    }
  }
  return (await Promise.all(wanted)).join("");
}

export async function pictureOf(svg: SVGSVGElement, scale: number): Promise<Blob> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const width = svg.viewBox.baseVal.width;
  const height = svg.viewBox.baseVal.height;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(width * scale));
  copy.setAttribute("height", String(height * scale));
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = await fontsFor(svg);
  copy.prepend(style);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't make the picture."))), "image/png"));
}

/** The PNG's bytes as base64, for handing to Android. */
export async function base64(blob: Blob): Promise<string> {
  return (await toDataUrl(blob)).split(",")[1]!;
}
