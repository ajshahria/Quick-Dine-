import { useEffect, useRef } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

/** Keyboard behaviour for a modal: focus moves in, stays in, Escape closes, focus returns afterwards. */
export function useDialog<T extends HTMLElement>(open: boolean, onClose: () => void) {
    const ref = useRef<T>(null);
    const close = useRef(onClose);
    useEffect(() => { close.current = onClose; });

    useEffect(() => {
        if (!open) return;
        const opener = document.activeElement as HTMLElement | null;
        const items = () => [...(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
        (ref.current?.querySelector<HTMLElement>("[data-autofocus]") ?? items()[0])?.focus();

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") { close.current(); return; }
            if (event.key !== "Tab") return;
            const all = items();
            const first = all[0];
            const last = all[all.length - 1];
            const inside = ref.current?.contains(document.activeElement);
            if (event.shiftKey && (!inside || document.activeElement === first)) { event.preventDefault(); last?.focus(); }
            else if (!event.shiftKey && (!inside || document.activeElement === last)) { event.preventDefault(); first?.focus(); }
        };
        document.addEventListener("keydown", onKeyDown);
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = "";
            opener?.focus?.();
        };
    }, [open]);

    return ref;
}
