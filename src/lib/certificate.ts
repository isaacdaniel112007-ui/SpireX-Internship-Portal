import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

export interface CertificatePdfInput {
  certificateCode: string;
  studentName: string;
  internId: string;
  domain: string;
  durationText: string;
  issueDate: string;
  verificationUrl: string;
  organizationName: string;
  signatoryName: string;
  signatoryTitle: string;
}

/**
 * Generates an official landscape PDF certificate for SpireX Foundation
 * with an embedded QR code linking to the public verification endpoint.
 */
export async function generateCertificatePdf(input: CertificatePdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  // Landscape A4: 842 x 595 pt
  const page = pdfDoc.addPage([842, 595]);
  const { width, height } = page.getSize();

  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const navy = rgb(0.06, 0.16, 0.28);
  const royal = rgb(0.11, 0.31, 0.85);
  const slate = rgb(0.32, 0.38, 0.46);
  const lightBg = rgb(0.97, 0.98, 1);
  const gold = rgb(0.78, 0.6, 0.2);

  // Subtle background & double border
  page.drawRectangle({ x: 0, y: 0, width, height, color: lightBg });
  page.drawRectangle({
    x: 24,
    y: 24,
    width: width - 48,
    height: height - 48,
    borderColor: navy,
    borderWidth: 3,
    color: rgb(1, 1, 1),
  });
  page.drawRectangle({
    x: 34,
    y: 34,
    width: width - 68,
    height: height - 68,
    borderColor: gold,
    borderWidth: 1.2,
  });

  // Top Navy Header Band
  page.drawRectangle({
    x: 34,
    y: height - 118,
    width: width - 68,
    height: 84,
    color: navy,
  });

  const orgTitle = input.organizationName.toUpperCase();
  const orgWidth = fontBold.widthOfTextAtSize(orgTitle, 22);
  page.drawText(orgTitle, {
    x: (width - orgWidth) / 2,
    y: height - 74,
    size: 22,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  const subHeader = "OFFICIAL INTERNSHIP COMPLETION CERTIFICATE";
  const subWidth = fontRegular.widthOfTextAtSize(subHeader, 11);
  page.drawText(subHeader, {
    x: (width - subWidth) / 2,
    y: height - 98,
    size: 11,
    font: fontRegular,
    color: rgb(0.75, 0.85, 0.98),
  });

  // Main Certificate Copy
  const certHeading = "CERTIFICATE OF COMPLETION";
  const certHeadWidth = fontBold.widthOfTextAtSize(certHeading, 24);
  page.drawText(certHeading, {
    x: (width - certHeadWidth) / 2,
    y: height - 170,
    size: 24,
    font: fontBold,
    color: navy,
  });

  const presentedTo = "This is proudly presented to";
  page.drawText(presentedTo, {
    x: (width - fontItalic.widthOfTextAtSize(presentedTo, 13)) / 2,
    y: height - 208,
    size: 13,
    font: fontItalic,
    color: slate,
  });

  const nameSize = input.studentName.length > 28 ? 26 : 32;
  const nameWidth = fontBold.widthOfTextAtSize(input.studentName, nameSize);
  page.drawText(input.studentName, {
    x: (width - nameWidth) / 2,
    y: height - 250,
    size: nameSize,
    font: fontBold,
    color: royal,
  });

  // Underline under student name
  page.drawLine({
    start: { x: 190, y: height - 262 },
    end: { x: width - 190, y: height - 262 },
    thickness: 1,
    color: gold,
  });

  const internLine = `Intern ID: ${input.internId}`;
  page.drawText(internLine, {
    x: (width - fontBold.widthOfTextAtSize(internLine, 12)) / 2,
    y: height - 285,
    size: 12,
    font: fontBold,
    color: navy,
  });

  const body1 = `for successfully completing all required engineering tasks, weekly technical presentations,`;
  const body2 = `and mentorship evaluations in the domain of ${input.domain}`;
  const body3 = `during the internship tenure (${input.durationText}).`;

  page.drawText(body1, {
    x: (width - fontRegular.widthOfTextAtSize(body1, 13)) / 2,
    y: height - 322,
    size: 13,
    font: fontRegular,
    color: slate,
  });
  page.drawText(body2, {
    x: (width - fontBold.widthOfTextAtSize(body2, 13)) / 2,
    y: height - 344,
    size: 13,
    font: fontBold,
    color: navy,
  });
  page.drawText(body3, {
    x: (width - fontRegular.widthOfTextAtSize(body3, 13)) / 2,
    y: height - 366,
    size: 13,
    font: fontRegular,
    color: slate,
  });

  // QR Code on bottom-left
  const qrDataUrl = await QRCode.toDataURL(input.verificationUrl, {
    width: 220,
    margin: 1,
    color: { dark: "#0F2942", light: "#FFFFFF" },
  });
  const qrBase64 = qrDataUrl.split(",")[1];
  const qrImage = await pdfDoc.embedPng(Buffer.from(qrBase64, "base64"));

  page.drawImage(qrImage, {
    x: 68,
    y: 66,
    width: 84,
    height: 84,
  });

  page.drawText("Scan to verify authenticity", {
    x: 64,
    y: 52,
    size: 8.5,
    font: fontRegular,
    color: slate,
  });

  // Metadata center-bottom
  page.drawText(`Certificate ID: ${input.certificateCode}`, {
    x: 200,
    y: 108,
    size: 10.5,
    font: fontBold,
    color: navy,
  });
  page.drawText(`Issue Date: ${input.issueDate}`, {
    x: 200,
    y: 88,
    size: 10.5,
    font: fontRegular,
    color: slate,
  });
  page.drawText(`Verify URL: ${input.verificationUrl}`, {
    x: 200,
    y: 68,
    size: 8.5,
    font: fontRegular,
    color: royal,
  });

  // Authorized Signatory bottom-right
  page.drawLine({
    start: { x: width - 250, y: 105 },
    end: { x: width - 68, y: 105 },
    thickness: 1,
    color: navy,
  });
  page.drawText(input.signatoryName, {
    x: width - 245,
    y: 86,
    size: 11,
    font: fontBold,
    color: navy,
  });
  page.drawText(input.signatoryTitle, {
    x: width - 245,
    y: 70,
    size: 9,
    font: fontRegular,
    color: slate,
  });

  return pdfDoc.save();
}
