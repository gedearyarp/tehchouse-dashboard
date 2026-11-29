"use client";

import { Download } from "lucide-react";

export function PrintButton({ label = "Download PDF" }: { label?: string }) {
  return (
    <button className="btn-secondary" onClick={() => window.print()}>
      <Download size={15} /> {label}
    </button>
  );
}
