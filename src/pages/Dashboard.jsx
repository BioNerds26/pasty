import { useEffect, useState } from "react";
import { Check, Copy, Users } from "lucide-react";

import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";

function Card({ children, className = "" }) {
  return (
    <div className={`rounded-2xl border border-border bg-card p-6 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

function StudentDashboard({ profile }) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(profile.parent_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard may be blocked; the code is still visible */
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome, {profile.full_name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your analytics dashboard is coming in a later phase.
        </p>
      </div>

      <Card className="max-w-xl">
        <h2 className="text-sm font-medium text-muted-foreground">Your parent code</h2>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="font-mono text-3xl font-semibold tracking-widest text-primary">
            {profile.parent_code}
          </span>
          <button
            type="button"
            onClick={copyCode}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium transition hover:bg-muted"
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          Give this code to your parent. They enter it when they sign up as a Parent to
          follow your progress.
        </p>
      </Card>
    </div>
  );
}

function ParentDashboard({ profile, userId }) {
  const [links, setLinks] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    supabase
      .from("parent_student_links")
      .select("id, status, student:profiles!student_id(id, full_name)")
      .eq("parent_id", userId)
      .eq("status", "active")
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) setFailed(true);
        else setLinks(data);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome, {profile.full_name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Progress graphs and printable reports are coming in a later phase.
        </p>
      </div>

      <Card className="max-w-xl">
        <h2 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Users className="size-4" /> Linked students
        </h2>
        {failed ? (
          <p className="mt-3 text-sm text-destructive">Couldn't load linked students.</p>
        ) : links === null ? (
          <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
        ) : links.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No students linked yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {links.map((l) => (
              <li key={l.id} className="py-2.5 text-sm font-medium">
                {l.student?.full_name ?? "Student"}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

export default function Dashboard() {
  const { user, profile, profileLoading } = useAuth();

  if (profileLoading) {
    return <p className="py-24 text-center text-sm text-muted-foreground">Loading…</p>;
  }
  if (!profile) {
    return (
      <Card className="mx-auto max-w-md text-center">
        <p className="text-sm text-muted-foreground">
          We couldn't load your profile. Try refreshing the page, or log out and back in.
        </p>
      </Card>
    );
  }

  return profile.role === "parent" ? (
    <ParentDashboard profile={profile} userId={user.id} />
  ) : (
    <StudentDashboard profile={profile} />
  );
}
