import { useCallback, useEffect, useRef, useState } from "react";
import { Turnstile } from "@marsidev/react-turnstile";
import { useTheme } from "../context/ThemeContext";

const MAX_TOKEN_AGE = 100_000;

export function useCommentVerification(active: boolean) {
  const { theme } = useTheme();
  const tokenRef = useRef<{ value: string; createdAt: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [generation, setGeneration] = useState(0);
  const clear = useCallback(() => {
    tokenRef.current = null;
    setReady(false);
  }, []);
  const reset = useCallback(() => {
    clear();
    setError(false);
    setGeneration(value => value + 1);
  }, [clear]);

  useEffect(() => {
    if (!active) clear();
  }, [active, clear]);

  useEffect(() => {
    reset();
  }, [theme, reset]);

  useEffect(() => {
    if (!active || !ready) return;
    const timer = setTimeout(reset, MAX_TOKEN_AGE);
    return () => clearTimeout(timer);
  }, [active, ready, reset, generation]);

  const consume = () => {
    const token = tokenRef.current;
    if (!active || !token || Date.now() - token.createdAt >= MAX_TOKEN_AGE) {
      if (token) reset();
      return null;
    }
    reset();
    return token.value;
  };

  const verification = active ? (
    <div className="mt-3 max-w-full" aria-label="Comment anti-bot verification">
      <Turnstile
        key={generation}
        siteKey={process.env.NEXT_PUBLIC_ADD_COMMENT_TURNSTILE_SITE_KEY!}
        options={{ size: "compact", appearance: "always", execution: "render", theme }}
        onSuccess={value => {
          tokenRef.current = { value, createdAt: Date.now() };
          setReady(true);
          setError(false);
        }}
        onExpire={reset}
        onError={() => { clear(); setError(true); }}
        onTimeout={() => { clear(); setError(true); }}
      />
      {error && (
        <div className="text-xs text-text-secondary" role="alert">
          Verification could not be completed. {" "}
          <button type="button" className="underline" onClick={reset}>Try again</button>
        </div>
      )}
    </div>
  ) : null;

  return { ready: active && ready, consume, reset, verification };
}
