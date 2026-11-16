import { useState } from "react";
import { Dna } from "lucide-react";

// The Pasty logo (put your file at public/logo.png). If it is missing, a small icon shows instead.
export default function BrandLogo() {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Dna className="size-[18px]" strokeWidth={2.25} />
      </span>
    );
  }
  return <img src="/logo.png" alt="Pasty Logo" className="h-8 w-auto" onError={() => setFailed(true)} />;
}
