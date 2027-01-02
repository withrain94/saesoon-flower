"use client";

import { useActiveSection } from "@/hooks/useActiveSection";
import { useT } from "@/hooks/useLocale";
import { sectionIds, sectionTabs, type SectionId } from "./sections";

/** done: 다 고른 단계 — ✓ 표시 (어디까지 했는지 한눈에) */
export default function SectionTabs({ done }: { done: Partial<Record<SectionId, boolean>> }) {
  const [active, setActive] = useActiveSection(sectionIds);
  const t = useT();

  return (
    <nav className="sticky top-14 z-20 bg-white px-5 py-2">
      <ul className="flex rounded-xl bg-soft p-1">
        {sectionTabs.map((tab, index) => (
          <li key={tab.id} className="flex-1">
            <a
              href={`#${tab.id}`}
              onClick={() => setActive(tab.id)}
              className={`flex h-full items-center justify-center gap-1.5 rounded-[10px] px-1 py-2 text-center text-[14.5px] leading-tight font-semibold transition ${
                active === tab.id ? "bg-strong text-white shadow-sm" : "text-body"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                  done[tab.id] ? "bg-brand text-white" : active === tab.id ? "bg-white text-strong" : "bg-white text-sub"
                }`}
              >
                {done[tab.id] ? "✓" : index + 1}
              </span>
              {t.sectionTabs[tab.key]}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
