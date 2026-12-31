import { useSyncExternalStore } from "react";
import { isServerWaking, onServerWakeChange } from "../lib/serverWake.ts";

export default function ServerWakeNotice() {
    const waking = useSyncExternalStore(onServerWakeChange, isServerWaking);

    return (
        <div role="status" className="fixed bottom-4 inset-x-4 z-50 flex justify-center pointer-events-none">
            {waking && (
                <p className="bg-primary text-white text-xs leading-relaxed px-5 py-3 rounded-md shadow-lg flex items-center gap-3">
                    <span className="size-3 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" aria-hidden="true" />
                    The server is waking up. The first visit can take up to a minute.
                </p>
            )}
        </div>
    );
}
