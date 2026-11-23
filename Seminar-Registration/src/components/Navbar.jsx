import { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import AuthControls from "./AuthControls";

const links = [
  ["#seminars", "Seminars"], ["#how-it-works", "How It Works"],
  ["#features", "Features"], ["#faqs", "FAQs"], ["#contact", "Contact"],
];

export default function Navbar() {
  const [mobileMenuIsOpen, setMobileMenuIsOpen] = useState(false);
  const menuId = useId();
  const root = useRef(null);
  const toggle = useRef(null);
  const menu = useRef(null);
  const logo = useRef(null);

  useEffect(() => {
    if (!mobileMenuIsOpen) return;
    const onKey = event => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) {
        event.preventDefault();
        setMobileMenuIsOpen(false);
        toggle.current?.focus();
      }
    };
    const onOutside = event => { if (!root.current?.contains(event.target)) setMobileMenuIsOpen(false); };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const onResize = () => {
      if (!desktop.matches) return;
      if (menu.current?.contains(document.activeElement) || document.activeElement === toggle.current) logo.current?.focus();
      setMobileMenuIsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onOutside);
    desktop.addEventListener("change", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onOutside);
      desktop.removeEventListener("change", onResize);
    };
  }, [mobileMenuIsOpen]);

  const navigate = event => {
    setMobileMenuIsOpen(false);
    const target = document.getElementById(event.currentTarget.hash.slice(1));
    if (target) window.requestAnimationFrame(() => {
      target.tabIndex = -1;
      target.focus({ preventScroll: true });
    });
  };

  return (
    <nav ref={root} aria-label="Main navigation" className="fixed top-0 z-50 w-full border-b border-slate-800/50 bg-slate-950/90 text-white shadow-md backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
        <a ref={logo} href="#top" onClick={navigate} className="shrink-0 rounded-md py-2 text-2xl font-medium">Event-O</a>
        <div className="hidden items-center gap-5 lg:flex xl:gap-8">
          {links.map(([href, label]) => <a key={href} href={href} onClick={navigate} className="rounded-md py-3 text-sm hover:text-indigo-300">{label}</a>)}
        </div>
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <AuthControls onOpenLogin={() => setMobileMenuIsOpen(false)} />
          <button ref={toggle} type="button" aria-label={mobileMenuIsOpen ? "Close menu" : "Open menu"} aria-expanded={mobileMenuIsOpen} aria-controls={menuId} onClick={() => setMobileMenuIsOpen(open => !open)} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white lg:hidden">
            {mobileMenuIsOpen ? <X aria-hidden="true" size={22} /> : <Menu aria-hidden="true" size={22} />}
          </button>
        </div>
      </div>
      <div ref={menu} id={menuId} hidden={!mobileMenuIsOpen} className="max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain border-t border-slate-800 bg-slate-950 p-3 lg:hidden">
        {links.map(([href, label]) => <a key={href} href={href} onClick={navigate} className="block rounded-lg px-4 py-3 text-sm text-slate-300 hover:bg-slate-800 hover:text-white">{label}</a>)}
      </div>
    </nav>
  );
}
