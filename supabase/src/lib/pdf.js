// Turns the A4 report element into a one-page A4 PDF.
// html2canvas and jsPDF are loaded only when the button is pressed, so they never slow down the rest of the site.

import { A4_HEIGHT, A4_WIDTH } from "../components/admin/ReportCard";

export async function renderReportPdf(element) {
  const [h2c, pdfLib] = await Promise.all([import("html2canvas"), import("jspdf")]);
  const html2canvas = h2c.default ?? h2c;
  const JsPDF = pdfLib.jsPDF ?? pdfLib.default;

  if (document.fonts?.ready) await document.fonts.ready; // so the text is drawn in the site font

  const canvas = await html2canvas(element, {
    scale: 2, // twice the pixels: crisp text
    backgroundColor: "#ffffff",
    useCORS: true,
    logging: false,
    width: A4_WIDTH,
    height: A4_HEIGHT,
    windowWidth: A4_WIDTH,
    windowHeight: A4_HEIGHT,
    scrollX: 0,
    scrollY: 0,
    onclone: (doc) => {
      // The report is parked off-screen. Bring it to the top left of the copy that gets drawn.
      const copy = doc.querySelector("[data-report-export]");
      if (copy) {
        copy.style.position = "absolute";
        copy.style.left = "0px";
        copy.style.top = "0px";
      }
      // White page behind it, and nothing from the site theme that the drawing library cannot read
      doc.documentElement.style.background = "#ffffff";
      doc.documentElement.classList.remove("dark");
      doc.body.style.background = "#ffffff";
      const style = doc.createElement("style");
      style.textContent = "[data-report-export], [data-report-export] * { border-color: currentColor; outline: none; box-shadow: none; text-shadow: none; }";
      doc.head.appendChild(style);
    },
  });

  const pdf = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  pdf.addImage(canvas.toDataURL("image/jpeg", 0.96), "JPEG", 0, 0, 210, 297, undefined, "FAST");
  return pdf.output("blob");
}

// Saves a file to the computer or phone
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
