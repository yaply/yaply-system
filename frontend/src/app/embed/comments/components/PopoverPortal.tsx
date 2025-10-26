import { createPortal } from "react-dom";
import { useEffect, useState } from "react";

export function PopoverPortal({ children }: { children: any }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(children, document.body);
}
