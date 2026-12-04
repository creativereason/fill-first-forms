import { useEffect, useRef, useState } from "react";
import { Hr } from "./pages/Hr";
import { How } from "./pages/How";
import { Request } from "./pages/Request";
import { Why } from "./pages/Why";
import { useAssistant } from "./lib/useAssistant";

const PAGES = [
  { hash: "#/", label: "Request leave" },
  { hash: "#/hr", label: "HR review" },
  { hash: "#/how", label: "How it works" },
  { hash: "#/why", label: "Why does this exist?" },
];

function useHash() {
  const [hash, setHash] = useState(() => window.location.hash || "#/");
  useEffect(() => {
    const on = () => {
      setHash(window.location.hash || "#/");
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash;
}

export function App() {
  const hash = useHash();
  const assistant = useAssistant();
  const page = PAGES.find((p) => p.hash === hash)?.hash ?? "#/";
  // Each view gets its own title, and focus moves to its content, as a page load would.
  const shown = useRef(page);
  useEffect(() => {
    document.title = `${PAGES.find((p) => p.hash === page)!.label.replace("?", "")} · Fill-First Forms`;
    if (shown.current !== page) document.getElementById("main")?.focus({ preventScroll: true });
    shown.current = page;
  }, [page]);
  return (
    <>
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }} className="bg-primary text-primary-foreground sr-only rounded px-4 py-2 focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50">
        Skip to main content
      </a>
      <header className="bg-background border-b">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <a href="#/" className="inline-flex min-h-6 items-center text-sm font-semibold">
            Fill-First Forms
          </a>
          <nav aria-label="Main" className="flex flex-wrap gap-5 text-sm">
            {PAGES.map((p) => (
              <a key={p.hash} href={p.hash} aria-current={p.hash === page ? "page" : undefined} className={`border-b-2 pb-1 ${p.hash === page ? "border-primary text-foreground" : "text-muted-foreground hover:text-foreground border-transparent"}`}>
                {p.label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-4xl px-5 outline-none">
        {page === "#/hr" ? <Hr /> : page === "#/why" ? <Why /> : page === "#/how" ? <How assistant={assistant} /> : <Request assistant={assistant} />}
      </main>
      <footer className="border-border text-muted-foreground mt-20 border-t">
        <div className="mx-auto max-w-4xl space-y-2 px-5 py-8 text-[13px] leading-relaxed">
          <p>
            A concept demo by <a className="link" href="https://creativereason.com">Brian Schwartz</a>. It isn’t affiliated with or endorsed by the U.S. Department of Labor or any employer, and it isn’t legal advice.
          </p>
          <p>
            Use made-up details. {assistant ? `Nothing is saved here, but messages typed to the assistant go to ${assistant.provider}.` : "Nothing you type is saved or sent anywhere."} Reloading the page clears it. Rules summarized from 29 CFR Part 825, checked December 2026; see the <a className="link" href="https://www.dol.gov/agencies/whd/fmla">Department of Labor’s FMLA pages</a>.
          </p>
        </div>
      </footer>
    </>
  );
}
