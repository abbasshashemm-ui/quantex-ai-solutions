/** A value some part of a page sets and others follow, without rendering. */
export function shared<T>(first: T) {
  let value = first;
  const followers = new Set<(value: T) => void>();
  return {
    get: () => value,
    set: (next: T) => {
      if (next === value) return;
      value = next;
      followers.forEach((fn) => fn(value));
    },
    /** Calls `fn` with the value now and whenever it changes; returns how to stop. */
    follow: (fn: (value: T) => void) => {
      followers.add(fn);
      fn(value);
      return () => {
        followers.delete(fn);
      };
    },
  };
}
