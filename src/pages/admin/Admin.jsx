import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BellPlus, FileUp, Power, ShieldCheck, TriangleAlert, Wrench } from "lucide-react";

import AnnouncementsManager from "../../components/admin/AnnouncementsManager";
import BulkImportModal from "../../components/admin/BulkImportModal";
import FeaturesManager from "../../components/admin/FeaturesManager";
import FreeTopics from "../../components/admin/FreeTopics";
import OrdersManager, { countPendingOrders } from "../../components/admin/OrdersManager";
import Modal from "../../components/Modal";
import ParentLinks from "../../components/admin/ParentLinks";
import QuestionForm from "../../components/admin/QuestionForm";
import QuestionList from "../../components/admin/QuestionList";
import QuestionStats from "../../components/admin/QuestionStats";
import ReportedQuestions, { countPendingReports } from "../../components/admin/ReportedQuestions";
import StudentsManager from "../../components/admin/StudentsManager";
import Segmented from "../../components/Segmented";
import Toast, { useToast } from "../../components/Toast";
import { fetchMaintenance, fetchSiteFlags, setMaintenance, setPilot } from "../../lib/maintenance";
import { isConfigured } from "../../lib/plan";

// Button that closes the site to all students (maintenance page) and opens it again. Admins are never blocked.
function MaintenanceSwitch() {
  const [on, setOn] = useState(null); // null = loading
  const [busy, setBusy] = useState(false);
  const { toast, show, dismiss } = useToast();

  useEffect(() => {
    fetchMaintenance().then((v) => setOn(v ?? false));
  }, []);

  async function toggle() {
    const next = !on;
    const ok = window.confirm(
      next
        ? "Turn ON maintenance mode?\nEvery student will see the 'Under maintenance' page. You (admin) can still use the site."
        : "Turn OFF maintenance mode and open the site to students again?"
    );
    if (!ok) return;
    setBusy(true);
    try {
      setOn(await setMaintenance(next));
      show(next ? "Maintenance mode is ON: students can't open the site" : "Site is open for students again");
    } catch (e) {
      show(e.message || "Could not change it");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Toast toast={toast} onClose={dismiss} />
      <button
        type="button"
        onClick={toggle}
        disabled={busy || on === null}
        className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-60 ${
          on ? "bg-amber-500 text-white hover:opacity-90" : "border border-border bg-card hover:border-primary"
        }`}
      >
        {on ? <Power className="size-4" /> : <Wrench className="size-4" />}
        {on === null ? "…" : on ? "Maintenance ON: open site to students" : "Close site for maintenance"}
      </button>
    </>
  );
}

// The pilot: hides the price and the subscribe call to action from every student and shows the
// WhatsApp card instead. Off by default, and it never changes what anyone can open.
function PilotSwitch() {
  const [on, setOn] = useState(null); // null = loading
  const [busy, setBusy] = useState(false);
  const { toast, show, dismiss } = useToast();

  useEffect(() => {
    fetchSiteFlags().then((flags) => setOn(flags ? flags.pilot : false));
  }, []);

  async function toggle() {
    const next = !on;
    const ok = window.confirm(
      next
        ? "Turn ON the pilot?\nEvery student stops seeing the price and the subscribe button, and sees the WhatsApp card instead. Nobody's access changes: locked chapters stay locked and Pro students keep Pro."
        : "Turn OFF the pilot and show the price to students again?"
    );
    if (!ok) return;
    setBusy(true);
    try {
      setOn(await setPilot(next));
      show(next ? "Pilot is ON: students see no price" : "Pilot is OFF: the price is back");
    } catch (e) {
      show(e.message || "Could not change it");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Toast toast={toast} onClose={dismiss} />
      <button
        type="button"
        role="switch"
        aria-checked={Boolean(on)}
        onClick={toggle}
        disabled={busy || on === null}
        className={`inline-flex h-10 items-center gap-2.5 rounded-xl border px-3.5 text-sm font-semibold transition disabled:opacity-60 ${
          on
            ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            : "border-border bg-card hover:border-primary"
        }`}
      >
        <span
          aria-hidden="true"
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
            on ? "bg-emerald-600" : "bg-muted-foreground/40"
          }`}
        >
          <span
            className={`inline-block size-4 rounded-full bg-white shadow transition ${
              on ? "translate-x-4" : "translate-x-0.5"
            }`}
          />
        </span>
        {on === null ? "Pilot…" : on ? "Pilot ON: students see no price" : "Pilot OFF: price shown"}
      </button>
    </>
  );
}

function QuestionBank({ initialEditing }) {
  const [editing, setEditing] = useState(initialEditing ?? null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [bulkOpen, setBulkOpen] = useState(false);
  const { toast, show, dismiss } = useToast();
  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="space-y-8">
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title="Edit question" maxWidth="max-w-4xl">
        {editing && (
          <QuestionForm
            key={editing.id}
            editing={editing}
            onSaved={() => {
              setEditing(null);
              refresh();
              show("Question updated");
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Modal>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Add one question at a time, or import a whole file.</p>
        <button
          type="button"
          onClick={() => setBulkOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary/40 bg-accent px-4 text-sm font-semibold text-accent-foreground transition hover:border-primary"
        >
          <FileUp className="size-4" /> Import Bulk Questions (JSON / CSV)
        </button>
      </div>
      <BulkImportModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onImported={(n) => {
          refresh();
          show(`${n} question${n === 1 ? "" : "s"} imported`);
        }}
      />
      <Toast toast={toast} onClose={dismiss} />
      <QuestionForm editing={null} onSaved={refresh} onCancel={() => {}} />
      <QuestionList
        refreshKey={refreshKey}
        editingId={editing?.id}
        onEdit={setEditing}
        onDeleted={(id) => editing?.id === id && setEditing(null)}
      />
    </div>
  );
}

export default function Admin() {
  const navigate = useNavigate();
  const [tab, setTab] = useState("questions");
  const [pending, setPending] = useState(0);
  const [pendingOrders, setPendingOrders] = useState(0);
  const [jump, setJump] = useState({ question: null, n: 0 });

  useEffect(() => {
    countPendingReports().then(setPending);
    countPendingOrders().then(setPendingOrders);
  }, []);

  const editFromReport = useCallback((question) => {
    setJump((j) => ({ question, n: j.n + 1 }));
    setTab("questions");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <ShieldCheck className="size-6 text-primary" /> Admin panel
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Add questions, manage student plans, send messages & weekly quizzes.</p>
        </div>

        <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("messages")}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition hover:opacity-90"
        >
          <BellPlus className="size-4" /> Send Message / Weekly Quiz
        </button>
        </div>
      </div>

      <div className="max-w-full overflow-x-auto">
        <Segmented
          label="Admin sections"
          value={tab}
          onChange={(value) => (value === "ai-grading" ? navigate("/admin/ai-grading") : setTab(value))}
          options={[
            { value: "questions", label: "Question bank" },
            { value: "reports", label: "Reported questions", badge: pending },
            { value: "orders", label: "Orders", badge: pendingOrders },
            { value: "students", label: "Students & referrals" },
            { value: "messages", label: "Messages & quizzes" },
            { value: "parents", label: "Parent links" },
            { value: "free", label: "Free topics" },
            { value: "features", label: "Switches" },
            { value: "stats", label: "Counters" },
            { value: "ai-grading", label: "AI grading" },
          ]}
        />
      </div>

      {!isConfigured && (
        <div className="flex gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <p>
            Your WhatsApp number and price are not set yet, so students see a disabled payment button.
            Open <code>src/lib/plan.js</code> on GitHub and fill in the first lines.
          </p>
        </div>
      )}

      {tab === "questions" && <QuestionBank key={jump.n} initialEditing={jump.question} />}
      {tab === "reports" && <ReportedQuestions onEdit={editFromReport} onCountChange={setPending} />}
      {tab === "orders" && <OrdersManager onCountChange={setPendingOrders} />}
      {tab === "students" && <StudentsManager />}
      {tab === "messages" && <AnnouncementsManager />}
      {tab === "parents" && <ParentLinks />}
      {tab === "free" && <FreeTopics />}
      {tab === "features" && (
        <FeaturesManager
          siteSwitches={
            <>
              <MaintenanceSwitch />
              <PilotSwitch />
            </>
          }
        />
      )}
      {tab === "stats" && <QuestionStats />}
    </div>
  );
}
