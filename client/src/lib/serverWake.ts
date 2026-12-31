import type { AxiosInstance, InternalAxiosRequestConfig } from "axios";

// The API sleeps when nobody has used it for a while and needs up to a minute to start.
const SLOW_AFTER_MS = 4000;
const RETRY_DELAYS_MS = [2000, 5000, 10000, 20000];

type RetriedConfig = InternalAxiosRequestConfig & { wakeRetries?: number };

let waking = false;
const slow = new Set<InternalAxiosRequestConfig>();
const timers = new WeakMap<InternalAxiosRequestConfig, ReturnType<typeof setTimeout>>();
const listeners = new Set<() => void>();

function update() {
    const next = slow.size > 0;
    if (next === waking) return;
    waking = next;
    listeners.forEach((listener) => listener());
}

export const isServerWaking = () => waking;
export function onServerWakeChange(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
}

function start(config: InternalAxiosRequestConfig) {
    timers.set(config, setTimeout(() => { slow.add(config); update(); }, SLOW_AFTER_MS));
}
function finish(config?: InternalAxiosRequestConfig) {
    if (!config) return;
    clearTimeout(timers.get(config));
    slow.delete(config);
    update();
}

/** Tracks slow requests, and repeats reads that a gateway refuses while the API starts. */
export function trackServerWake(api: AxiosInstance) {
    api.interceptors.request.use((config) => { start(config); return config; });
    api.interceptors.response.use(
        (response) => { finish(response.config); return response; },
        async (error) => {
            const config = error?.config as RetriedConfig | undefined;
            const attempt = config?.wakeRetries ?? 0;
            const starting = [502, 503, 504].includes(error?.response?.status) && config?.method === "get";
            if (!config || !starting || attempt >= RETRY_DELAYS_MS.length) {
                finish(config);
                throw error;
            }
            clearTimeout(timers.get(config));
            slow.add(config);
            update();
            await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
            try {
                config.wakeRetries = attempt + 1;
                return await api.request(config);
            } finally { finish(config); }
        },
    );
}
