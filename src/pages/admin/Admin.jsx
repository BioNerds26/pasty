import { useState } from "react";
import { FileUp, ShieldCheck, TriangleAlert } from "lucide-react";

import BulkImportModal from "../../components/admin/BulkImportModal";
import QuestionForm from "../../components/admin/QuestionForm";
import QuestionList from "../../components/admin/QuestionList";
import StudentsManager from "../../components/admin/StudentsManager";
import Segmented from "../../components/Segmented";
import Toast, { useToast } from "../../components/Toast";
import { isConfigured } from "../../lib/plan";

function QuestionBank() {
  const [editing, setEditing] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [bulkOpen, setBulkOpen] = useState(false);
  const { toast, show, dismiss } = useToast();
  const refresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="space-y-8">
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
      <QuestionForm
        editing={editing}
        onSaved={() => {
          setEditing(null);
          refresh();
        }}
        onCancel={() => setEditing(null)}
      />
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
  const [tab, setTab] = useState("questions");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <ShieldCheck className="size-6 text-primary" /> Admin panel
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Add questions and manage student plans.</p>
        </div>
        <Segmented
          label="Admin sections"
          value={tab}
          onChange={setTab}
          options={[
            { value: "questions", label: "Question bank" },
            { value: "students", label: "Students & subscriptions" },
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

      {tab === "questions" ? <QuestionBank /> : <StudentsManager />}
    </div>
  );
}
