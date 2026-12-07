
'use client';

import { Printer } from 'lucide-react';

export function PrintReceiptButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 print:hidden"
    >
      <Printer className="size-4" />
      Print Receipt
    </button>
  );
}
