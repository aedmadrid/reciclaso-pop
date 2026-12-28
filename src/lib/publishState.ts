import { useEffect, useState } from "react";

let open = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function openPublishDialog(): void {
  if (open) return;
  open = true;
  emit();
}

export function closePublishDialog(): void {
  if (!open) return;
  open = false;
  emit();
}

/** Estado global del diálogo de publicar (bottom sheet / popover). */
export function usePublishDialogOpen(): boolean {
  const [value, setValue] = useState(false);
  useEffect(() => {
    setValue(open);
    return subscribe(() => setValue(open));
  }, []);
  return value;
}
