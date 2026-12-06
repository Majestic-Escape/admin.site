"use client";

import React, { Suspense } from "react";
import WebhooksPage from "./webhooks-page";

// useSearchParams (table state in the URL) needs a Suspense boundary above it.
export default function Page() {
  return (
    <Suspense fallback={<div className="pt-12 text-center text-sm text-muted-foreground">Loading…</div>}>
      <WebhooksPage />
    </Suspense>
  );
}
