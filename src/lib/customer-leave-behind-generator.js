import { readFile } from "fs/promises";
import path from "path";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const OFFICE_PHONE = "(203) 753-9700";
const OFFICE_EMAIL = "adamk@nxtstepflooring.com";
const OFFICE_ADDRESS = "1604 Thomaston Ave, Waterbury, CT 06704";
const WEBSITE_URL = "nxtstepflooring.com";

function cleanDisplayValue(value) {
  const text = String(value ?? "").trim();
  if (!text || text.toLowerCase() === "edit") return "";
  return text;
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = String(value).split("-");
  if (!year || !month || !day) return String(value);
  return `${month}/${day}/${year}`;
}

function formatQuantity(job = {}) {
  const quantity = cleanDisplayValue(job.quantity);
  if (!quantity) return "";
  const rawUnit = cleanDisplayValue(job.unit).toUpperCase();
  const normalizedUnit = rawUnit === "SYD" ? "SY" : rawUnit;
  return [quantity, normalizedUnit].filter(Boolean).join(" ");
}

function wrapText(text, font, size, maxWidth) {
  const words = String(text ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}

function drawWrappedText(page, text, options) {
  const {
    x,
    y,
    maxWidth,
    font,
    size,
    color,
    lineHeight = size * 1.34,
  } = options;

  let cursorY = y;
  for (const line of wrapText(text, font, size, maxWidth)) {
    page.drawText(line, { x, y: cursorY, font, size, color });
    cursorY -= lineHeight;
  }

  return cursorY;
}

function drawUpperLabel(page, text, options) {
  const {
    x,
    y,
    font,
    color,
    spacing = 2.2,
    size = 8,
  } = options;

  page.drawText(String(text).toUpperCase(), {
    x,
    y,
    font,
    size,
    color,
    characterSpacing: spacing,
  });
}

function drawPolygon(page, points, color) {
  const [first, ...rest] = points;
  const pathData = [
    `M ${first.x} ${first.y}`,
    ...rest.map((point) => `L ${point.x} ${point.y}`),
    "Z",
  ].join(" ");

  page.drawSvgPath(pathData, {
    color,
    borderColor: color,
    borderWidth: 0,
  });
}

function drawRule(page, x, y, width, color) {
  page.drawRectangle({
    x,
    y,
    width,
    height: 2,
    color,
  });
}

async function embedPngIfAvailable(pdf, fileName) {
  try {
    const bytes = await readFile(path.join(process.cwd(), "public", fileName));
    return await pdf.embedPng(bytes);
  } catch (error) {
    console.error(`Leave-behind asset missing: ${fileName}`, error);
    return null;
  }
}

function getPalette(variant) {
  if (variant === "bw") {
    return {
      paper: rgb(1, 1, 1),
      card: rgb(0.985, 0.985, 0.985),
      white: rgb(1, 1, 1),
      ink: rgb(0.08, 0.08, 0.08),
      muted: rgb(0.38, 0.38, 0.38),
      accent: rgb(0.08, 0.08, 0.08),
      accentSoft: rgb(0.94, 0.94, 0.94),
      dark: rgb(0.12, 0.12, 0.12),
      border: rgb(0.76, 0.76, 0.76),
      borderStrong: rgb(0.5, 0.5, 0.5),
    };
  }

  return {
    paper: rgb(0.992, 0.986, 0.978),
    card: rgb(1, 0.988, 0.97),
    white: rgb(1, 1, 1),
    ink: rgb(0.1, 0.11, 0.16),
    muted: rgb(0.43, 0.46, 0.5),
    accent: rgb(0.91, 0.54, 0.14),
    accentSoft: rgb(0.98, 0.94, 0.9),
    dark: rgb(0.14, 0.12, 0.12),
    border: rgb(0.88, 0.82, 0.75),
    borderStrong: rgb(0.79, 0.67, 0.53),
  };
}

function drawProjectCard(page, job, fonts, palette) {
  const headline = [
    cleanDisplayValue(job.jobNumber ? `#${job.jobNumber}` : ""),
    cleanDisplayValue(job.customerName),
  ]
    .filter(Boolean)
    .join(" / ");
  const dateLabel = formatDate(job.installDate);
  const material = cleanDisplayValue(job.materialType);
  const quantity = formatQuantity(job);
  const address = cleanDisplayValue(job.installAddress);

  page.drawRectangle({
    x: 56,
    y: 440,
    width: 280,
    height: 142,
    color: palette.card,
    borderColor: palette.border,
    borderWidth: 0.9,
  });

  drawUpperLabel(page, "Project details", {
    x: 74,
    y: 556,
    font: fonts.bold,
    color: palette.muted,
    spacing: 2,
    size: 7.5,
  });
  drawRule(page, 74, 540, 72, palette.accent);

  page.drawText(headline || "Next Step Flooring", {
    x: 74,
    y: 518,
    font: fonts.bold,
    size: 12,
    color: palette.ink,
  });

  const detailRows = [
    ["Install date", dateLabel],
    ["Material", material],
    ["Quantity", quantity],
  ].filter(([, value]) => value);

  let rowY = 494;
  for (const [label, value] of detailRows) {
    drawUpperLabel(page, label, {
      x: 74,
      y: rowY,
      font: fonts.bold,
      color: palette.muted,
      spacing: 1.7,
      size: 6.8,
    });
    page.drawText(value, {
      x: 164,
      y: rowY - 1,
      font: fonts.regular,
      size: 10,
      color: palette.ink,
    });
    rowY -= 22;
  }

  if (address) {
    drawUpperLabel(page, "Install address", {
      x: 74,
      y: rowY,
      font: fonts.bold,
      color: palette.muted,
      spacing: 1.7,
      size: 6.8,
    });
    drawWrappedText(page, address, {
      x: 74,
      y: rowY - 15,
      maxWidth: 232,
      font: fonts.regular,
      size: 9.5,
      color: palette.ink,
      lineHeight: 12,
    });
  }
}

function drawSupportCard(page, fonts, palette) {
  page.drawRectangle({
    x: 56,
    y: 250,
    width: 280,
    height: 152,
    color: palette.white,
    borderColor: palette.border,
    borderWidth: 0.9,
  });

  drawUpperLabel(page, "After your install", {
    x: 74,
    y: 376,
    font: fonts.bold,
    color: palette.muted,
    spacing: 2,
    size: 7.5,
  });
  drawRule(page, 74, 360, 94, palette.accent);

  const supportTextBottom = drawWrappedText(
    page,
    "If something needs attention or you have care questions, call the office. We will help coordinate the right next step.",
    {
      x: 74,
      y: 338,
      maxWidth: 230,
      font: fonts.regular,
      size: 9.5,
      color: palette.ink,
      lineHeight: 12.5,
    }
  );

  const warrantyY = Math.max(266, Math.min(286, supportTextBottom - 40));

  page.drawRectangle({
    x: 74,
    y: warrantyY,
    width: 164,
    height: 34,
    color: palette.accentSoft,
    borderColor: palette.borderStrong,
    borderWidth: 0.8,
  });
  page.drawText("1-year labor warranty", {
    x: 88,
    y: warrantyY + 12,
    font: fonts.bold,
    size: 10.2,
    color: palette.ink,
  });
}

function drawContactSidebar(page, fonts, palette, assets) {
  drawPolygon(
    page,
    [
      { x: 390, y: 746 },
      { x: 584, y: 746 },
      { x: 584, y: 46 },
      { x: 344, y: 46 },
    ],
    palette.dark
  );
  drawPolygon(
    page,
    [
      { x: 382, y: 746 },
      { x: 392, y: 746 },
      { x: 348, y: 46 },
      { x: 338, y: 46 },
    ],
    palette.accent
  );

  drawUpperLabel(page, "Stay connected", {
    x: 408,
    y: 676,
    font: fonts.bold,
    color: palette.white,
    spacing: 2.2,
    size: 8,
  });
  page.drawText("NEXT STEP", {
    x: 408,
    y: 646,
    font: fonts.bold,
    size: 22,
    color: palette.white,
  });
  drawUpperLabel(page, "Flooring", {
    x: 408,
    y: 628,
    font: fonts.bold,
    color: palette.accent,
    spacing: 4.2,
    size: 8.3,
  });

  page.drawText(OFFICE_PHONE, {
    x: 408,
    y: 590,
    font: fonts.bold,
    size: 12,
    color: palette.white,
  });
  page.drawText(OFFICE_ADDRESS, {
    x: 408,
    y: 570,
    font: fonts.regular,
    size: 9.1,
    color: palette.white,
  });
  page.drawText(WEBSITE_URL, {
    x: 408,
    y: 552,
    font: fonts.regular,
    size: 9.1,
    color: palette.white,
  });

  page.drawRectangle({
    x: 408,
    y: 416,
    width: 136,
    height: 112,
    color: palette.white,
    borderColor: palette.accent,
    borderWidth: 0.9,
  });
  if (assets.qr) {
    const scale = Math.min(88 / assets.qr.width, 88 / assets.qr.height);
    page.drawImage(assets.qr, {
      x: 432,
      y: 430,
      width: assets.qr.width * scale,
      height: assets.qr.height * scale,
    });
  }

  drawWrappedText(
    page,
    "Scan for care tips, inspiration, and the fastest way to reach our team.",
    {
      x: 408,
      y: 392,
      maxWidth: 138,
      font: fonts.regular,
      size: 9.2,
      color: palette.white,
      lineHeight: 12,
    }
  );

  page.drawRectangle({
    x: 408,
    y: 244,
    width: 142,
    height: 30,
    color: palette.white,
    borderColor: palette.accent,
    borderWidth: 0.9,
  });
  page.drawText(OFFICE_EMAIL, {
    x: 418,
    y: 255,
    font: fonts.bold,
    size: 8.9,
    color: palette.ink,
  });

  drawUpperLabel(page, "Thank you", {
    x: 408,
    y: 202,
    font: fonts.bold,
    color: palette.white,
    spacing: 2,
    size: 7.4,
  });
  drawWrappedText(
    page,
    "We appreciate the opportunity to work in your home or business and hope you love the finished result.",
    {
      x: 408,
      y: 180,
      maxWidth: 140,
      font: fonts.regular,
      size: 9.2,
      color: palette.white,
      lineHeight: 12,
    }
  );
}

export async function buildCustomerLeaveBehindPdf({ variant = "color", job = {} } = {}) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const palette = getPalette(variant);

  const assets = {
    logo: await embedPngIfAvailable(pdf, "next-step-logo.png"),
    qr: await embedPngIfAvailable(pdf, "website-qr.png"),
  };

  const { width, height } = page.getSize();
  const fonts = { regular, bold };

  page.drawRectangle({ x: 0, y: 0, width, height, color: palette.paper });
  page.drawRectangle({
    x: 28,
    y: 28,
    width: width - 56,
    height: height - 56,
    color: palette.white,
    borderColor: palette.border,
    borderWidth: 0.8,
  });

  if (assets.logo) {
    const scale = Math.min(236 / assets.logo.width, 96 / assets.logo.height);
    page.drawImage(assets.logo, {
      x: 54,
      y: 654,
      width: assets.logo.width * scale,
      height: assets.logo.height * scale,
    });
  } else {
    page.drawText("NEXT STEP", {
      x: 56,
      y: 694,
      font: bold,
      size: 28,
      color: palette.ink,
    });
    drawUpperLabel(page, "Flooring", {
      x: 58,
      y: 672,
      font: bold,
      color: palette.accent,
      spacing: 4.4,
      size: 8.8,
    });
  }

  drawUpperLabel(page, "Congratulations", {
    x: 56,
    y: 632,
    font: bold,
    color: palette.muted,
    spacing: 2.2,
    size: 8.3,
  });
  const headlineSize = 31;
  const headlineStart = "Enjoy your";
  const headlineAccent = "new flooring";
  const headlineX = 56;
  const headlineY = 590;
  const headlineGap = 10;
  page.drawText(headlineStart, {
    x: 56,
    y: headlineY,
    font: bold,
    size: headlineSize,
    color: palette.ink,
  });
  page.drawText(headlineAccent, {
    x: headlineX + bold.widthOfTextAtSize(headlineStart, headlineSize) + headlineGap,
    y: headlineY,
    font: bold,
    size: headlineSize,
    color: palette.accent,
  });

  drawWrappedText(
    page,
    "Thank you for choosing Next Step Flooring. We hope the finished result feels polished, comfortable, and ready for what comes next.",
    {
      x: 58,
      y: 560,
      maxWidth: 284,
      font: regular,
      size: 11,
      color: palette.muted,
      lineHeight: 15,
    }
  );

  drawProjectCard(page, job, fonts, palette);
  drawSupportCard(page, fonts, palette);
  drawContactSidebar(page, fonts, palette, assets);

  page.drawRectangle({
    x: 28,
    y: 28,
    width: width - 56,
    height: 44,
    color: palette.dark,
  });
  page.drawText("Care tips, inspiration, and project support:", {
    x: 60,
    y: 44,
    font: regular,
    size: 9.4,
    color: palette.white,
  });
  page.drawText(WEBSITE_URL.toUpperCase(), {
    x: 320,
    y: 41,
    font: bold,
    size: 16,
    color: palette.accent,
  });

  return Buffer.from(await pdf.save());
}
