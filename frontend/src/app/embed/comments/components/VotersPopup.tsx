import { useEffect, useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Voter {
  user_id: string;
  user_name: string;
  user_display_name: string;
  user_pfp: string;
}

interface VotersPopupProps {
  commentId: number;
  type: "upvote" | "downvote";
  onClose: () => void;
}

export default function VotersPopup({
  commentId,
  type,
  onClose,
}: VotersPopupProps) {
  const [voters, setVoters] = useState<Voter[]>([]);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const popupRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);

  const initRef = useRef(false);
  const inFlightPagesRef = useRef<Set<string>>(new Set());

  // --- Utils ---
  const dedupeByUserId = (arr: Voter[]) => {
    const map = new Map<string, Voter>();
    for (const v of arr) if (!map.has(v.user_id)) map.set(v.user_id, v);
    return Array.from(map.values());
  };

  // --- Fetch voters ---
  const fetchVoters = useCallback(
    async (pageToFetch: number) => {
      if (isLoading || !hasMore) {
        return;
      }

      const key = `${commentId}-${type}-${pageToFetch}`;
      if (inFlightPagesRef.current.has(key)) {
        return;
      }
      inFlightPagesRef.current.add(key);

      setIsLoading(true);

      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/reactions/pagination/fetch`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              page: pageToFetch,
              comment_id: commentId,
              type,
            }),
          }
        );

        const result = await response.json();

        if (result?.status === "success") {
          const newVoters = (result.data as Voter[]) ?? [];
          setVoters((prev) => dedupeByUserId([...prev, ...newVoters]));
          setHasMore(newVoters.length === 20);
        } else {
          setHasMore(false);
        }
      } catch (err) {
      } finally {
        inFlightPagesRef.current.delete(key);
        setIsLoading(false);
      }
    },
    [commentId, type, isLoading, hasMore]
  );

  // --- Initial load ---
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    fetchVoters(1);
  }, [fetchVoters]);

  // --- IntersectionObserver Setup ---
  useEffect(() => {
    const container = popupRef.current;
    const sentinel = sentinelRef.current;

    if (!container || !sentinel) {
      return;
    }

    // Cleanup old observer
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }

    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            if (hasMore && !isLoading) {
              setPage((prev) => prev + 1);
            }
          }
        });
      },
      {
        root: container,
        rootMargin: "150px",
        threshold: 0.2,
      }
    );

    observerRef.current.observe(sentinel);

    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, [voters.length, hasMore, isLoading]);

  // --- Fetch next page when page changes ---
  useEffect(() => {
    if (page > 1) {
      fetchVoters(page);
    }
  }, [page, fetchVoters]);

  // --- Close logic ---
  const resetStateAndClose = () => {
    setVoters([]);
    setPage(1);
    setHasMore(true);
    setIsLoading(false);
    inFlightPagesRef.current.clear();
    initRef.current = false;
    onClose();
  };

  // --- ESC to close ---
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") resetStateAndClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // --- Render ---
  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[11000]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        aria-modal
        role="dialog"
      >
        <motion.div
          ref={popupRef}
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="relative w-[520px] max-w-[92vw] max-h-[72vh] overflow-y-auto
                     bg-[var(--color-popover)]
                     text-[var(--color-popover-foreground)]
                     border border-[var(--color-popover-border)]
                     rounded-2xl shadow-xl p-4 pb-8"
        >
          {/* Close Button */}
          <button
            onClick={resetStateAndClose}
            className="absolute top-2 right-3 text-lg font-bold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
            aria-label="Close"
          >
            ×
          </button>

          {/* Title */}
          <h2 className="text-lg font-semibold mb-3 text-center">
            {type === "upvote" ? "Upvoters" : "Downvoters"}
          </h2>

          {/* User List */}
          <div className="flex flex-col gap-2 pb-6">
            {voters.length > 0
              ? voters.map((v) => (
                  <a
                    key={v.user_id}
                    href={`${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/${v.user_name}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 px-2 py-2 rounded-lg hover:bg-[var(--color-popover-hover)] transition-colors"
                  >
                    <img
                      src={v.user_pfp}
                      alt={v.user_display_name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    <span className="truncate text-base font-medium">
                      {v.user_display_name}
                    </span>
                  </a>
                ))
              : !isLoading && (
                  <p className="text-sm text-center text-[var(--color-text-secondary)]">
                    No {type === "upvote" ? "upvoters" : "downvoters"} yet.
                  </p>
                )}

            {/* Sentinel (always rendered) */}
            <div
              ref={sentinelRef}
              className="text-center py-3 text-sm text-[var(--color-text-secondary)]"
            >
              {isLoading
                ? "Loading more..."
                : hasMore
                ? "Scroll to load more"
                : "You've reached the void... There is nothing else to see here."}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
