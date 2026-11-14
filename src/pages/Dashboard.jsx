import { useAuth } from "../lib/auth";

function Card({ children, className = "" }) {
  return (
    <div className={`rounded-2xl border border-border bg-card p-6 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value || "—"}</dd>
    </div>
  );
}

export default function Dashboard() {
  const { profile, profileLoading } = useAuth();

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
        <h2 className="text-sm font-medium text-muted-foreground">Your details</h2>
        <dl className="mt-2 divide-y divide-border">
          <Row label="Username" value={profile.username && `@${profile.username}`} />
          <Row label="Year" value={profile.school_year} />
          <Row label="School" value={profile.school} />
          <Row label="WhatsApp" value={profile.phone} />
          <Row label="Parent's WhatsApp" value={profile.parent_phone} />
        </dl>
      </Card>
    </div>
  );
}
