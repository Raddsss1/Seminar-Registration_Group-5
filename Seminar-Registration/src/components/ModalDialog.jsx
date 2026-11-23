import { useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { lockPageScroll } from "../lib/scroll-lock";

export default function ModalDialog({ title, onClose, busy = false, narrow = false, children }) {
  const titleId = useId();
  const dialog = useRef(null);
  const heading = useRef(null);
  const backdropPress = useRef(false);

  useLayoutEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    const unlock = lockPageScroll();
    // Native modals keep focus inside and make the background inert.
    element.showModal();
    heading.current.focus({ preventScroll: true });
    return () => {
      element.close();
      unlock();
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);

  const outside = event => {
    if (event.target !== event.currentTarget) return false;
    const rect = event.currentTarget.getBoundingClientRect();
    return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
  };

  const keepFocusInside = event => {
    if (event.key !== "Tab") return;
    const element = dialog.current;
    const items = [...element.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]')]
      .filter(item => item.tabIndex >= 0 && !item.matches(":disabled") && !item.closest("[hidden], [inert]") && item.getClientRects().length)
      .filter(item => {
        if (item.type !== "radio" || !item.name) return true;
        const group = [...element.querySelectorAll('input[type="radio"]')].filter(radio => radio.name === item.name);
        return item === (group.find(radio => radio.checked) || group[0]);
      });
    const active = document.activeElement;
    if (!items.length) { event.preventDefault(); heading.current.focus(); }
    else if (event.shiftKey && (active === items[0] || !items.includes(active))) {
      event.preventDefault(); items.at(-1).focus();
    } else if (!event.shiftKey && (active === items.at(-1) || !items.includes(active))) {
      event.preventDefault(); items[0].focus();
    }
  };

  return createPortal(
    <dialog ref={dialog} aria-labelledby={titleId} aria-modal="true" aria-busy={busy}
      onKeyDown={keepFocusInside}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] rounded-2xl border border-slate-700 bg-slate-950 p-0 text-white shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm ${narrow ? "max-w-md" : "max-w-2xl"}`}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); }}
      onPointerDown={event => { backdropPress.current = outside(event); }}
      onPointerUp={event => { if (backdropPress.current && outside(event) && !busy) onClose(); backdropPress.current = false; }}
      onPointerCancel={() => { backdropPress.current = false; }}>
      <div className="flex max-h-[calc(100dvh-2rem)] min-w-0 flex-col">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-800 p-5 sm:px-6">
          <h2 ref={heading} tabIndex={-1} id={titleId} className="min-w-0 break-words pt-2 text-xl font-bold outline-none sm:text-2xl">{title}</h2>
          <button type="button" aria-label="Close dialog" disabled={busy} onClick={onClose} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40"><X aria-hidden="true" size={20} /></button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-5 sm:p-6">{children}</div>
      </div>
    </dialog>, document.body,
  );
}
