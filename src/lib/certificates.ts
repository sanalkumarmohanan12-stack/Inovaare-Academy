import "server-only";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  setCharacterSpacing,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { PRODUCT_NAME } from "./brand";
import { LOGO } from "./certificate-logo";
import { db } from "./db";
import { mediaBytes } from "./media";
import type { Score } from "./quiz";
import { isAdmin } from "./roles";

// Certificates for passing the final assessment of a training. The page shows one with `CertificateView`, and
// `certificatePdf` draws the same one as a PDF to download.

/** What a certificate says. Empty fields are shown as blanks to fill in, as in the admin page's preview. */
export type CertificateData = {
  id: string | null;
  learnerName: string | null;
  trainingName: string;
  issuedAt: Date | null;
  /** The percentage of correct answers. */
  score: number | null;
  signer: string | null;
  signerTitle: string | null;
  /** A PNG in the media folder. */
  signature: string | null;
};

export const percentOf = ({ correct, total }: { correct: number; total: number }) =>
  total > 0 ? Math.round((correct / total) * 100) : 0;

export const dateOf = (date: Date) =>
  date.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

/**
 * Gives a learner the certificate of a training. Someone who passes again keeps the certificate they have, with its
 * first date, unless they now did better.
 */
export async function issueCertificate(
  user: { id: string; name: string },
  productId: string,
  score: Score,
) {
  const product = await db.product.findUniqueOrThrow({
    where: { id: productId },
    select: { name: true, training: true },
  });
  const { training } = product;
  const signed = {
    trainingId: training?.id ?? null,
    signer: training?.signer ?? null,
    signerTitle: training?.signerTitle ?? null,
    signature: training?.signature ?? null,
  };
  const key = { userId: user.id, productId };
  const earlier = await db.certificate.findUnique({ where: { userId_productId: key } });
  if (earlier && percentOf(earlier) >= percentOf(score)) return earlier;
  const data = {
    learnerName: user.name.trim() || "Learner",
    trainingName: product.name,
    correct: score.correct,
    total: score.total,
    ...signed,
  };
  return db.certificate.upsert({
    where: { userId_productId: key },
    create: { ...key, ...data },
    update: data,
  });
}

/** A certificate, for the person it was given to or an admin. Null for anyone else. */
export async function getCertificate(id: string, viewer: { id: string; role?: string | null }) {
  const found = await db.certificate.findUnique({
    where: { id },
    include: { product: { select: { slug: true } } },
  });
  if (!found || (found.userId !== viewer.id && !isAdmin(viewer.role))) return null;
  return found;
}

export const toData = (c: NonNullable<Awaited<ReturnType<typeof getCertificate>>>) =>
  ({
    id: c.id,
    learnerName: c.learnerName,
    trainingName: c.trainingName,
    issuedAt: c.issuedAt,
    score: percentOf(c),
    signer: c.signer,
    signerTitle: c.signerTitle,
    signature: c.signature,
  }) satisfies CertificateData;

/** The certificate's number, as printed on it. */
export const numberOf = (id: string) => id.slice(-10).toUpperCase();

// ---------- The PDF ----------

/** A4, sideways, in points. */
const W = 842;
const H = 595;

const hex = (color: string) => {
  const n = parseInt(color.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const INK = hex("#16213a");
const MUTED = hex("#5d6680");
const BLANK = hex("#a7aec0");
const BLUE = hex("#043cb5");
const GOLD = hex("#c39a3f");
const PALE_GOLD = hex("#ead9ad");
const CREAM = hex("#fffdf7");

/** The standard PDF fonts only have Western letters. Others are written without their accents, or as "?". */
function writable(font: PDFFont, text: string) {
  const plain = text.normalize("NFKD").replace(/[̀-ͯ]/g, "");
  return [...plain]
    .map((letter) => {
      try {
        font.encodeText(letter);
        return letter;
      } catch {
        return "?";
      }
    })
    .join("");
}

type Line = {
  text: string;
  font: PDFFont;
  size: number;
  y: number;
  color?: ReturnType<typeof rgb>;
  /** Space between letters. */
  spacing?: number;
  /** The text gets smaller until it is this wide. */
  fit?: number;
  x?: number;
};

/** Writes a line, centered on `x`. Returns how wide it is. */
function write(page: PDFPage, line: Line) {
  const { font, y, color = INK, spacing = 0, fit = W - 160, x = W / 2 } = line;
  const text = writable(font, line.text);
  const widthAt = (size: number) =>
    font.widthOfTextAtSize(text, size) + spacing * Math.max(0, text.length - 1);
  let size = line.size;
  while (size > 8 && widthAt(size) > fit) size -= 0.5;
  const width = widthAt(size);
  if (spacing) page.pushOperators(setCharacterSpacing(spacing));
  page.drawText(text, { x: x - width / 2, y, size, font, color });
  if (spacing) page.pushOperators(setCharacterSpacing(0));
  return width;
}

/** A small diamond, as an ornament. */
function diamond(page: PDFPage, x: number, y: number, r: number, color = GOLD) {
  page.drawSvgPath(`M0 ${-r} L${r} 0 L0 ${r} L${-r} 0 Z`, { x, y, color });
}

/** Draws a certificate as a PDF. */
export async function certificatePdf(data: CertificateData) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificate of Completion – ${data.trainingName}`);
  pdf.setAuthor(PRODUCT_NAME);
  pdf.setCreator(PRODUCT_NAME);
  const page = pdf.addPage([W, H]);
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const serifItalic = await pdf.embedFont(StandardFonts.TimesRomanItalic);
  const name = await pdf.embedFont(StandardFonts.TimesRomanBoldItalic);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Paper and frame.
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: CREAM });
  page.drawRectangle({
    x: 18,
    y: 18,
    width: W - 36,
    height: H - 36,
    borderColor: BLUE,
    borderWidth: 3,
  });
  page.drawRectangle({
    x: 27,
    y: 27,
    width: W - 54,
    height: H - 54,
    borderColor: GOLD,
    borderWidth: 0.8,
  });
  for (const [x, y] of [
    [27, 27],
    [W - 27, 27],
    [27, H - 27],
    [W - 27, H - 27],
  ]) {
    diamond(page, x, y, 6);
  }

  // The logo, at the top.
  const logoWidth = 150;
  const scale = logoWidth / LOGO.width;
  for (const path of LOGO.paths) {
    page.drawSvgPath(path.d, { x: (W - logoWidth) / 2, y: H - 62, scale, color: hex(path.fill) });
  }

  write(page, {
    text: "CERTIFICATE OF COMPLETION",
    font: sansBold,
    size: 15,
    spacing: 4,
    y: H - 120,
    color: BLUE,
  });
  page.drawLine({
    start: { x: W / 2 - 60, y: H - 136 },
    end: { x: W / 2 + 60, y: H - 136 },
    thickness: 0.8,
    color: GOLD,
  });
  diamond(page, W / 2, H - 136, 3.5);

  write(page, {
    text: "This is to certify that",
    font: serifItalic,
    size: 15,
    y: H - 178,
    color: MUTED,
  });
  write(page, {
    text: data.learnerName ?? "Learner's name",
    font: name,
    size: 42,
    y: H - 236,
    color: data.learnerName ? INK : BLANK,
    fit: 560,
  });
  page.drawLine({
    start: { x: W / 2 - 220, y: H - 250 },
    end: { x: W / 2 + 220, y: H - 250 },
    thickness: 0.8,
    color: PALE_GOLD,
  });
  write(page, {
    text: "has successfully completed the training",
    font: serifItalic,
    size: 15,
    y: H - 282,
    color: MUTED,
  });
  write(page, { text: data.trainingName, font: sansBold, size: 24, y: H - 320, fit: 600 });
  write(page, {
    text:
      data.score === null
        ? "and passed its final assessment with a score of __%."
        : `and passed its final assessment with a score of ${data.score}%.`,
    font: serif,
    size: 14,
    y: H - 350,
    color: MUTED,
  });

  // Date on the left, the seal in the middle, and the signature on the right.
  const footY = 120;
  const left = 220;
  const right = W - 220;
  write(page, {
    text: data.issuedAt ? dateOf(data.issuedAt) : "Date of completion",
    font: serif,
    size: 15,
    x: left,
    y: footY + 8,
    color: data.issuedAt ? INK : BLANK,
    fit: 200,
  });
  if (data.signature) {
    const bytes = await mediaBytes(data.signature);
    if (bytes) {
      const image = await pdf.embedPng(bytes);
      const fit = image.scaleToFit(190, 62);
      page.drawImage(image, { x: right - fit.width / 2, y: footY + 2, ...fit });
    }
  }
  for (const x of [left, right]) {
    page.drawLine({
      start: { x: x - 105, y: footY },
      end: { x: x + 105, y: footY },
      thickness: 0.8,
      color: INK,
    });
  }
  write(page, {
    text: "DATE",
    font: sansBold,
    size: 8.5,
    spacing: 1.5,
    x: left,
    y: footY - 16,
    color: MUTED,
  });
  write(page, {
    text: data.signer || "Signer's name",
    font: sansBold,
    size: 11,
    x: right,
    y: footY - 17,
    color: data.signer ? INK : BLANK,
    fit: 230,
  });
  write(page, {
    text: data.signerTitle || "Title",
    font: sans,
    size: 9.5,
    x: right,
    y: footY - 31,
    color: data.signerTitle ? MUTED : BLANK,
    fit: 230,
  });

  // The seal.
  const seal = { x: W / 2, y: footY + 6 };
  page.drawCircle({ ...seal, size: 40, color: GOLD });
  page.drawCircle({ ...seal, size: 34, borderColor: CREAM, borderWidth: 1 });
  page.drawCircle({ ...seal, size: 31, borderColor: CREAM, borderWidth: 0.5 });
  write(page, {
    text: "ELEVATE",
    font: sansBold,
    size: 8,
    spacing: 1.6,
    x: seal.x,
    y: seal.y + 7,
    color: CREAM,
  });
  diamond(page, seal.x, seal.y - 2, 3, CREAM);
  write(page, {
    text: "CERTIFIED",
    font: sansBold,
    size: 6.5,
    spacing: 1.2,
    x: seal.x,
    y: seal.y - 14,
    color: CREAM,
  });

  write(page, {
    text: data.id
      ? `Certificate no. ${numberOf(data.id)}  ·  ${PRODUCT_NAME}`
      : `Certificate no. ——————  ·  ${PRODUCT_NAME}`,
    font: sans,
    size: 8,
    y: 44,
    color: MUTED,
  });

  return pdf.save();
}

/** The file name to download it as. */
export const fileNameOf = (data: CertificateData) =>
  `Certificate - ${data.trainingName}${data.learnerName ? ` - ${data.learnerName}` : ""}.pdf`
    .replace(/[\\/:*?"<>|]+/g, " ")
    .replace(/\s+/g, " ");

/** A PDF to download. */
export function pdfResponse(pdf: Uint8Array, fileName: string) {
  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      // The name in plain letters for old browsers, and in full for the others.
      "content-disposition": `attachment; filename="${fileName.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "cache-control": "private, no-store",
    },
  });
}
