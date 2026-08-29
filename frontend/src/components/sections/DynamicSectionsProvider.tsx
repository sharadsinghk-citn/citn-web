"use client";

// DynamicSectionsProvider — fetches ALL dynamic sections for one page in a
// SINGLE request (/api/public/page-sections?page=…) and shares them with
// the <SectionSlot /> markers placed around the page's existing sections.
// Performance rule (spec §15): exactly one request per page render, never
// one per section. No polling, no refetch loops.

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { DynamicSection } from "@/lib/pageSections";

type Ctx = { sections: DynamicSection[]; loaded: boolean };

const PageSectionsContext = createContext<Ctx>({ sections: [], loaded: false });

export function usePageSections() {
  return useContext(PageSectionsContext);
}

export default function DynamicSectionsProvider({
  page,
  children,
}: {
  page: string;
  children: ReactNode;
}) {
  const [sections, setSections] = useState<DynamicSection[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`/api/public/page-sections?page=${encodeURIComponent(page)}`)
      .then((res) => res.json())
      .then((data) => {
        if (alive) setSections(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (alive) setSections([]); // fail-safe: page renders without sections
      })
      .finally(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, [page]);

  return <PageSectionsContext.Provider value={{ sections, loaded }}>{children}</PageSectionsContext.Provider>;
}
