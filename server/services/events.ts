import { EventEmitter } from "node:events";
// In-process only: with more than one API instance, replace this with a shared
// channel. Owners would still see changes on their next refresh.
const bus = new EventEmitter();
bus.setMaxListeners(0);
export const announce = (restaurantId: string) => { bus.emit(restaurantId); };
export function subscribe(restaurantId: string, listener: () => void) {
  bus.on(restaurantId, listener);
  return () => { bus.off(restaurantId, listener); };
}
