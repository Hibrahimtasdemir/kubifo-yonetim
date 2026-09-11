"use client";

import { useEffect } from "react";

export default function TermManagementEnhancer() {
  useEffect(() => {
    const operationalDetails = document.querySelector<HTMLDetailsElement>(
      "[data-term-management-root] main > div > details:last-of-type",
    );

    if (operationalDetails) {
      operationalDetails.open = true;
    }
  }, []);

  return null;
}
