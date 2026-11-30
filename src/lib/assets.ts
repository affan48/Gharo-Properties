/**
 * Tiny asset-readiness registry. Heavy client components (3D scenes) register
 * a key while loading and resolve it once their first frame is ready.
 * The preloader reflects real progress from this registry — no artificial delays.
 */
type Listener = () => void;
const pending = new Set<string>();
const done = new Set<string>();
const listeners = new Set<Listener>();
let introDone = false;

const emit = () => listeners.forEach((l) => l());

export const assets = {
  register(key: string) {
    if (done.has(key)) return;
    pending.add(key);
    emit();
  },
  resolve(key: string) {
    pending.delete(key);
    done.add(key);
    emit();
  },
  snapshot() {
    return { pending: pending.size, done: done.size };
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export const intro = {
  isDone: () => introDone,
  markDone() {
    introDone = true;
    window.dispatchEvent(new Event("gp:intro-done"));
  },
  /** Run cb once the intro has completed (immediately if it already has / was skipped). */
  onDone(cb: () => void) {
    if (introDone) {
      cb();
      return () => {};
    }
    const h = () => cb();
    window.addEventListener("gp:intro-done", h, { once: true });
    return () => window.removeEventListener("gp:intro-done", h);
  },
};
