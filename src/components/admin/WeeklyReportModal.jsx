import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Download, LoaderCircle, MessageCircle, Share2, TriangleAlert } from "lucide-react";

import Modal from "../Modal";
import ReportCard, { A4_HEIGHT, A4_WIDTH } from "./ReportCard";
import { downloadBlob, renderReportPdf } from "../../lib/pdf";
import { buildWhatsAppText, markSent, normalizeWhatsApp, reportFileName, whatsAppLink } from "../../lib/weeklyReport";

// Reads /logo.png into a data URL so the PDF drawing always has the picture. null if the file is missing.
let logoPromise = null;
function loadLogo() {
  logoPromise ??= fetch("/logo.png")
    .then((r) => {
      if (!r.ok || !(r.headers.get("content-type") || "").startsWith("image/")) throw new Error("no logo");
      return r.blob();
    })
    .then(
      (blob) =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        })
    )
    .catch(() => null);
  return logoPromise;
}

function canSharePdf() {
  try {
    if (typeof navigator === "undefined" || !navigator.canShare || !navigator.share) return false;
    const probe = new File([new Blob(["x"], { type: "application/pdf" })], "x.pdf", { type: "application/pdf" });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}

// student: profile row. report: from buildWeeklyReport. period: { from, to, weekStart, label }.
// sent: the log row if already sent this week. onSent(studentId) / onToast(message, tone) go back to the table.
export default function WeeklyReportModal({ student, report, period, sent, onClose, onSent, onToast }) {
  const open = Boolean(student);
  const [logo, setLogo] = useState(null);
  const [busy, setBusy] = useState(""); // "", "send", "pdf", "share"
  const [error, setError] = useState("");
  const [fallbackUrl, setFallbackUrl] = useState("");
  const [width, setWidth] = useState(0);
  const exportRef = useRef(null);
  const blobRef = useRef(null); // the finished PDF, so a retry does not draw it again
  const observer = useRef(null);

  useEffect(() => {
    if (open) loadLogo().then(setLogo);
  }, [open]);

  // New student: forget the old PDF and messages
  useEffect(() => {
    blobRef.current = null;
    setError("");
    setFallbackUrl("");
    setBusy("");
  }, [student?.id]);

  // Measures the space for the preview so the A4 page can be shrunk to fit a phone
  const previewBox = useCallback((node) => {
    observer.current?.disconnect();
    if (!node) return;
    setWidth(node.clientWidth);
    observer.current = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.current.observe(node);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);

  if (!open) return null;

  const digits = normalizeWhatsApp(student.parent_phone);
  const fileName = reportFileName(student.full_name);
  // Arabic: the parent is Egyptian and reads Arabic. Chapter names stay in English inside it,
  // because that is how the student learns the subject. Do not translate them.
  const text = buildWhatsAppText(student, report, period.label, "ar");
  const scale = width ? Math.min(1, width / A4_WIDTH) : 1;
  const shareOk = canSharePdf();
  const working = Boolean(busy);

  async function makePdf() {
    if (!blobRef.current) blobRef.current = await renderReportPdf(exportRef.current);
    return blobRef.current;
  }

  async function record() {
    try {
      await markSent(student.id, period.weekStart, report);
      onSent(student.id);
    } catch (e) {
      onToast?.(`Saved the PDF, but could not tick "Sent": ${e.message}`, "error");
    }
  }

  // Main button: PDF downloads, then the parent's WhatsApp chat opens
  async function downloadAndOpen() {
    if (working) return;
    setError("");
    setFallbackUrl("");
    setBusy("send");
    // The window must be opened right now, inside the click, or the browser blocks it as a pop-up.
    const win = digits ? window.open("about:blank", "_blank") : null;
    try {
      const blob = await makePdf();
      downloadBlob(blob, fileName);
      if (digits) {
        const url = whatsAppLink(digits, text);
        if (win && !win.closed) win.location.href = url;
        else setFallbackUrl(url);
      }
      await record();
      onToast?.(digits ? "PDF downloaded. Attach it in the WhatsApp chat and press send." : "PDF downloaded.");
    } catch (e) {
      win?.close();
      setError(`Could not make the PDF: ${e?.message || "unknown error"}. Please try again.`);
    } finally {
      setBusy("");
    }
  }

  // Download only (no WhatsApp, no tick)
  async function downloadOnly() {
    if (working) return;
    setError("");
    setBusy("pdf");
    try {
      downloadBlob(await makePdf(), fileName);
    } catch (e) {
      setError(`Could not make the PDF: ${e?.message || "unknown error"}. Please try again.`);
    } finally {
      setBusy("");
    }
  }

  // Phone share sheet with the PDF file attached
  async function sharePdf() {
    if (working) return;
    setError("");
    setBusy("share");
    try {
      const blob = await makePdf();
      const file = new File([blob], fileName, { type: "application/pdf" });
      await navigator.share({ files: [file], text, title: "Pasty weekly report" });
      await record();
    } catch (e) {
      if (e?.name !== "AbortError") setError(`Could not share the PDF: ${e?.message || "unknown error"}.`);
    } finally {
      setBusy("");
    }
  }

  return (
    <Modal open onClose={onClose} title={`Weekly report · ${student.full_name}`} maxWidth="max-w-4xl">
      <div className="space-y-4">
        {/* What you see here is exactly what goes into the PDF */}
        <div className="rounded-xl border border-border bg-muted/60 p-2 sm:p-3">
          <div ref={previewBox} className="mx-auto w-full" style={{ maxWidth: A4_WIDTH }}>
            <div
              className="overflow-hidden rounded-xl border border-border bg-white shadow-sm"
              style={{ width: A4_WIDTH * scale, height: A4_HEIGHT * scale }}
            >
              <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: A4_WIDTH, height: A4_HEIGHT }}>
                <ReportCard student={student} report={report} period={period} logo={logo} />
              </div>
            </div>
          </div>
        </div>

        {sent && (
          <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <Check className="size-3.5" strokeWidth={3} /> Already sent this week. Sending again is fine.
          </p>
        )}

        {digits ? (
          <p className="text-xs text-muted-foreground">
            WhatsApp opens a chat with the parent (+{digits}) and the weekly note already typed in Arabic: the week's numbers, the chapter to work on, and how to stop the messages. Attach the downloaded PDF and press send.
          </p>
        ) : (
          <p className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <span>
              This student has no usable parent WhatsApp number
              {student.parent_phone ? ` ("${student.parent_phone}")` : ""}. The PDF will still download, but WhatsApp
              will not open.
            </span>
          </p>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {fallbackUrl && (
          <p className="rounded-xl border border-border bg-background p-3 text-sm">
            Your browser blocked the new window.{" "}
            <a href={fallbackUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
              Tap here to open WhatsApp
            </a>
            .
          </p>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={downloadAndOpen}
            disabled={working}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-emerald-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {busy === "send" ? <LoaderCircle className="size-4 animate-spin" /> : <MessageCircle className="size-4" />}
            {busy === "send" ? "Making the PDF…" : digits ? "Download PDF & Open Parent WhatsApp" : "Download PDF"}
          </button>
          {shareOk && (
            <button
              type="button"
              onClick={sharePdf}
              disabled={working}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
            >
              {busy === "share" ? <LoaderCircle className="size-4 animate-spin" /> : <Share2 className="size-4" />}
              Share PDF…
            </button>
          )}
          {digits && (
            <button
              type="button"
              onClick={downloadOnly}
              disabled={working}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
            >
              {busy === "pdf" ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
              PDF only
            </button>
          )}
        </div>
      </div>

      {/* Full-size copy used to draw the PDF. It sits off-screen, outside the pop-up, so nothing clips it. */}
      {createPortal(
        <div
          ref={exportRef}
          data-report-export
          aria-hidden="true"
          style={{ position: "fixed", left: -10000, top: 0, width: A4_WIDTH, height: A4_HEIGHT, pointerEvents: "none" }}
        >
          <ReportCard student={student} report={report} period={period} logo={logo} />
        </div>,
        document.body
      )}
    </Modal>
  );
}
