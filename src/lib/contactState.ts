import { useEffect, useState } from "react";

export interface ContactAnchor {
  x: number;
  y: number;
}

export interface ContactTarget {
  username: string;
  anchor?: ContactAnchor;
}

let current: ContactTarget | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function openContactDialog(
  username: string,
  anchor?: ContactAnchor,
): void {
  current = { username, anchor };
  emit();
}

export function closeContactDialog(): void {
  if (!current) return;
  current = null;
  emit();
}

export function useContactDialog(): ContactTarget | null {
  const [value, setValue] = useState<ContactTarget | null>(null);
  useEffect(() => {
    setValue(current);
    return subscribe(() => setValue(current));
  }, []);
  return value;
}
