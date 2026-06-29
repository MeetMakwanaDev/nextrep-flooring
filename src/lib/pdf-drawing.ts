import { PDFFont, PDFPage, rgb } from "pdf-lib";

export function wrapPdfText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  function pushBrokenWord(word: string) {
    let segment = "";
    for (const char of word) {
      const candidate = `${segment}${char}`;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        segment = candidate;
      } else {
        if (segment) lines.push(segment);
        segment = char;
      }
    }
    if (segment) lines.push(segment);
  }

  for (const word of words) {
    if (!current && font.widthOfTextAtSize(word, size) > maxWidth) {
      pushBrokenWord(word);
      continue;
    }

    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next;
    } else {
      if (current) {
        lines.push(current);
        current = "";
      }

      if (font.widthOfTextAtSize(word, size) > maxWidth) {
        pushBrokenWord(word);
      } else {
        current = word;
      }
    }
  }

  if (current) lines.push(current);
  return lines;
}

export function drawPanel(page: PDFPage, x: number, yTop: number, width: number, height: number) {
  page.drawRectangle({
    x,
    y: yTop - height,
    width,
    height,
    borderWidth: 1,
    borderColor: rgb(0.84, 0.84, 0.84),
  });
}

export function drawSectionTitle(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  boldFont: PDFFont
) {
  page.drawText(text, {
    x,
    y,
    size: 12,
    font: boldFont,
    color: rgb(0.1, 0.1, 0.1),
  });
}

export function drawKeyValue(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  y: number,
  labelWidth: number,
  maxWidth: number,
  font: PDFFont,
  boldFont: PDFFont
) {
  if (!value) return y;

  page.drawText(`${label}:`, {
    x,
    y,
    size: 8.6,
    font: boldFont,
    color: rgb(0.2, 0.2, 0.2),
  });

  const lines = wrapPdfText(value, font, 8.6, maxWidth);
  let lineY = y;
  for (const line of lines) {
    page.drawText(line, {
      x: x + labelWidth,
      y: lineY,
      size: 8.6,
      font,
      color: rgb(0.2, 0.2, 0.2),
    });
    lineY -= 10.2;
  }

  return lineY - 2.5;
}

export function drawParagraph(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  width: number,
  font: PDFFont,
  size = 9.5,
  lineHeight = 12
) {
  const lines = text.split(/\r?\n/).flatMap((paragraph) => {
    if (!paragraph.trim()) return [""];
    return wrapPdfText(paragraph, font, size, width);
  });
  let cursorY = y;

  for (const line of lines) {
    if (line) {
      page.drawText(line, {
        x,
        y: cursorY,
        size,
        font,
        color: rgb(0.2, 0.2, 0.2),
      });
    }
    cursorY -= lineHeight;
  }

  return cursorY;
}
