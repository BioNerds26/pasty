import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Copy, LoaderCircle, MessageCircle, Pencil, RotateCcw, TriangleAlert } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "../lib/auth";
import { resolveYear9Scope } from "../lib/useCorePapers";
import { copyText } from "../lib/clipboard";
import {
  buildWhatsappMessage,
  createShare,
  loadSnapshot,
  markSent,
  parentLink,
  whatsappUrl,
} from "../lib/parentShare";
import { supabase } from "../lib/supabase";
import { isValidPhone, normalizePhone } from "../lib/username";
import { cx } from "../lib/utils";
import { inputClass } from "./AuthLayout";
import Modal from "./Modal";

// "Ask my parent to subscribe": shows the WhatsApp message the student can send to a parent. Nothing is ever sent
// automatically: the student has to press the button. The message holds a link to a public report page (/p/<token>)
// that the parent opens without logging in.
//   <ParentInviteModal open onClose={...} challenge={{ score: 4, total: 5 }} />   (challenge is optional)

const sendButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700";
const quietButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground";

// One line of Arabic with the English underneath
function Bilingual({ ar, en, className }) {
  return (
    <div className={className}>
      <p dir="rtl" lang="ar" className="font-medium leading-relaxed">
        {ar}
      </p>
      <p className="mt-0.5 text-sm text-muted-foreground">{en}</p>
    </div>
  );
}

export default function ParentInviteModal({ open, onClose, challenge = null }) {
  const { user, profile, board, patchProfile } = useAuth();
  const navigate = useNavigate();

  const [status, setStatus] = useState("loading"); // loading | empty | ready | error | setup
  const [attempt, setAttempt] = useState(0); // bumped by "Try again"
  const [snapshot, setSnapshot] = useState(null);
  const [token, setToken] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);
  const [copied, setCopied] = useState(false);
  const [opened, setOpened] = useState(false); // the WhatsApp button was pressed

  const firstName = (profile?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
  const savedPhone = profile?.parent_phone ?? "";

  // Load the results, then create (or refresh) the parent link
  useEffect(() => {
    if (!open || !user || !board) return;
    let cancelled = false;
    setStatus("loading");
    setOpened(false);

    (async () => {
      try {
        const scope = await resolveYear9Scope(profile);
        const { snapshot: snap } = await loadSnapshot(board, challenge, scope);
        if (cancelled) return;
        if (snap.totals.answered < 1) {
          setSnapshot(snap);
          setStatus("empty");
          return;
        }
        const share = await createShare(snap);
        if (cancelled) return;
        setSnapshot(snap);
        setToken(share.token);
        setStatus("ready");
      } catch (e) {
        if (!cancelled) setStatus(e?.message === "SETUP" ? "setup" : "error");
      }
    })();

    return () => {
      cancelled = true;
    };
    // challenge is read once per opening
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.id, board, attempt, profile?.school_year]);

  const link = token ? parentLink(token) : "";
  const message = useMemo(
    () => (snapshot && link ? buildWhatsappMessage(snapshot, firstName, link) : ""),
    [snapshot, link, firstName]
  );

  // The number the WhatsApp button will use: the saved one, or what was just typed if it is valid
  const needsPhone = !savedPhone || editingPhone;
  const typedOk = isValidPhone(phoneInput);
  const phoneForLink = needsPhone ? (typedOk ? phoneInput : savedPhone) : savedPhone;
  const href = message ? whatsappUrl(phoneForLink, message) : "";

  const savePhone = useCallback(
    async (raw) => {
      const value = normalizePhone(raw);
      setSavingPhone(true);
      const { error } = await supabase.from("profiles").update({ parent_phone: value }).eq("id", user.id);
      setSavingPhone(false);
      if (error) return false;
      patchProfile({ parent_phone: value });
      return true;
    },
    [user?.id, patchProfile]
  );

  async function onSavePhone() {
    setPhoneError("");
    if (!isValidPhone(phoneInput)) {
      setPhoneError("اكتب رقم واتساب ولي الأمر صح، ومعاه كود الدولة. Enter a valid number with country code, e.g. +201001234567");
      return;
    }
    const ok = await savePhone(phoneInput);
    if (!ok) {
      setPhoneError("الرقم ما اتحفظش، جرب تاني. The number could not be saved. Please try again.");
      return;
    }
    setEditingPhone(false);
    setPhoneInput("");
  }

  // The WhatsApp button is a normal link, so the browser opens it straight away. This runs at the same moment.
  function onSend(e) {
    // Something typed in the number box that is not a valid number: do not open WhatsApp with a wrong number
    if (needsPhone && phoneInput.trim() && !typedOk) {
      e.preventDefault();
      setPhoneError("الرقم مش صحيح. Check the number: country code first, e.g. +201001234567");
      return;
    }
    setOpened(true);
    markSent();
    if (needsPhone && typedOk) {
      savePhone(phoneInput).then((ok) => {
        if (ok) {
          setEditingPhone(false);
          setPhoneInput("");
        }
      });
    }
  }

  async function onCopy() {
    if (!link) return;
    if (await copyText(link)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function goToChallenge() {
    onClose();
    navigate("/welcome-challenge");
  }

  return (
    <Modal open={open} onClose={onClose} title="ابعت تقريرك لولي أمرك · Send your report to your parent" maxWidth="max-w-lg">
      {status === "loading" && (
        <div className="flex flex-col items-center gap-3 py-10 text-center text-sm text-muted-foreground" role="status">
          <LoaderCircle className="size-6 animate-spin" />
          <p dir="rtl" lang="ar">بنجهز تقريرك…</p>
          <p>Preparing your report…</p>
        </div>
      )}

      {status === "empty" && (
        <div className="space-y-5 py-2 text-center">
          <Bilingual
            ar="لازم تحل سؤال واحد على الأقل الأول عشان نجهز تقريرك."
            en="Solve at least one question first so we can prepare your report."
          />
          <button
            type="button"
            onClick={goToChallenge}
            className="inline-flex h-12 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          >
            ابدأ تحدي الـ 5 دقايق · Start the 5-minute challenge
          </button>
        </div>
      )}

      {(status === "error" || status === "setup") && (
        <div className="space-y-5 py-2 text-center">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            <TriangleAlert className="size-6" />
          </span>
          {status === "setup" ? (
            <Bilingual
              ar="الخاصية دي لسه بتتجهز. جرب بعد شوية."
              en="This feature is still being set up. Please try again a bit later."
            />
          ) : (
            <Bilingual
              ar="حصلت مشكلة وإحنا بنجهز تقريرك. اتأكد من النت وجرب تاني."
              en="Something went wrong preparing your report. Check your connection and try again."
            />
          )}
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold transition hover:bg-muted"
          >
            <RotateCcw className="size-4" /> حاول تاني · Try again
          </button>
        </div>
      )}

      {status === "ready" && (
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              الرسالة · The message
            </p>
            {/* Read-only preview of exactly what will be sent */}
            <div
              dir="rtl"
              lang="ar"
              aria-label="Message preview"
              className="whitespace-pre-wrap break-words rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm leading-relaxed"
            >
              {message}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              The link shows your results and a study plan. It never shows your phone number or username.
            </p>
          </div>

          {/* Parent's number */}
          <div className="space-y-2">
            {!needsPhone ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-muted/50 px-3.5 py-2.5 text-sm">
                <span className="min-w-0 text-muted-foreground">
                  هتتبعت لـ · Sending to <span dir="ltr" className="font-medium text-foreground">{savedPhone}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPhoneInput(savedPhone);
                    setEditingPhone(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <Pencil className="size-3" /> تغيير · Change
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="invite-parent-phone" className="text-sm font-medium">
                  رقم واتساب ولي الأمر · Parent's WhatsApp number
                </label>
                <div className="flex gap-2">
                  <input
                    id="invite-parent-phone"
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value);
                      setPhoneError("");
                    }}
                    placeholder="+20 100 123 4567"
                    className={cx(inputClass, "min-w-0 flex-1")}
                  />
                  <button
                    type="button"
                    onClick={onSavePhone}
                    disabled={savingPhone || !phoneInput.trim()}
                    className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border px-4 text-sm font-semibold transition hover:bg-muted disabled:opacity-60"
                  >
                    {savingPhone && <LoaderCircle className="size-4 animate-spin" />} حفظ · Save
                  </button>
                </div>
                {phoneError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {phoneError}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {savedPhone
                      ? "Change it here if the number is wrong."
                      : "Optional: without a number, WhatsApp will ask you who to send it to."}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <a href={href} target="_blank" rel="noopener noreferrer" onClick={onSend} className={sendButton}>
              <MessageCircle className="size-5" /> ابعت على واتساب · Send on WhatsApp
            </a>
            {opened && (
              <p role="status" className="flex items-start justify-center gap-1.5 text-center text-xs text-emerald-700 dark:text-emerald-300">
                <Check className="mt-0.5 size-3.5 shrink-0" strokeWidth={3} />
                اتفتح الواتساب. اضغط إرسال هناك عشان الرسالة توصل. WhatsApp opened: press send there.
              </p>
            )}
            <div className="flex justify-center">
              <button type="button" onClick={onCopy} className={quietButton}>
                {copied ? <Check className="size-4" strokeWidth={3} /> : <Copy className="size-4" />}
                <span aria-live="polite">{copied ? "اتنسخ · Copied" : "انسخ الرابط · Copy link"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
