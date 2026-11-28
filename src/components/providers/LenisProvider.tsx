"use client";

import React from "react";

/**
 * LenisProvider
 *
 * Smooth scrolling is natively handled by the browser's GPU compositor
 * via CSS (scroll-behavior: smooth). Bypassing JS scroll-hijacking eliminates
 * input latency, rubber-banding jank, and continuous RAF loop overhead.
 */
export default function LenisProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
