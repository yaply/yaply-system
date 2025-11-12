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
  type: initialType,
  onClose,
}: VotersPopupProps) {
  const [activeTab, setActiveTab] = useState<"upvote" | "downvote">(initialType);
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
    async (pageToFetch: number, tabType: "upvote" | "downvote") => {
      const key = `${commentId}-${tabType}-${pageToFetch}`;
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
              type: tabType,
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
    [commentId]
  );

  // --- Initial load and tab changes ---
  useEffect(() => {
    // Reset state when tab changes
    setVoters([]);
    setPage(1);
    setHasMore(true);
    setIsLoading(false);
    inFlightPagesRef.current.clear();
    
    // Fetch voters for current tab
    fetchVoters(1, activeTab);
  }, [activeTab, commentId, fetchVoters]);

  // --- Handle tab change ---
  const handleTabChange = (newTab: "upvote" | "downvote") => {
    if (newTab === activeTab) return;
    setActiveTab(newTab);
  };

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
      fetchVoters(page, activeTab);
    }
  }, [page, activeTab, fetchVoters]);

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
        className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[11000]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={resetStateAndClose}
        aria-modal
        role="dialog"
      >
        <motion.div
          ref={popupRef}
          initial={{ scale: 0.92, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 20 }}
          transition={{ duration: 0.2, ease: [0.4, 0.0, 0.2, 1] }}
          onClick={(e) => e.stopPropagation()}
          className="relative w-[520px] max-w-[92vw] max-h-[72vh] overflow-y-auto
                     bg-[var(--color-popover)]
                     text-[var(--color-popover-foreground)]
                     border-2 border-[var(--color-popover-border)]
                     rounded-2xl shadow-2xl p-5 pb-8"
        >
          {/* Close Button */}
          <button
            onClick={resetStateAndClose}
            className="absolute top-3 right-3 text-2xl font-bold text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] hover:rotate-90 transition-all duration-200"
            aria-label="Close"
          >
            ×
          </button>

          {/* Tabs */}
          <div className="flex gap-2 mb-4 border-b border-[var(--color-popover-border)]">
            <button
              onClick={() => handleTabChange("upvote")}
              className={`px-4 py-2 font-medium text-sm transition-colors border-b-2 ${
                activeTab === "upvote"
                  ? "text-orange-500 border-orange-500"
                  : "text-[var(--color-text-secondary)] border-transparent hover:text-[var(--color-popover-foreground)]"
              }`}
            >
              Upvotes
            </button>
            <button
              onClick={() => handleTabChange("downvote")}
              className={`px-4 py-2 font-medium text-sm transition-colors border-b-2 ${
                activeTab === "downvote"
                  ? "text-[var(--color-primary)] border-[var(--color-primary)]"
                  : "text-[var(--color-text-secondary)] border-transparent hover:text-[var(--color-popover-foreground)]"
              }`}
            >
              Downvotes
            </button>
          </div>

          {/* Title */}
          <h2 className="text-lg font-bold mb-4 text-center">
            {activeTab === "upvote" ? "Upvoters" : "Downvoters"}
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
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[var(--color-popover-hover)] transition-all duration-150 hover:scale-[1.01] group"
                  >
                    <img
                      src={v.user_pfp}
                      alt={v.user_display_name}
                      className="w-11 h-11 rounded-full object-cover ring-2 ring-[var(--color-border)] group-hover:ring-[var(--color-primary)] transition-all"
                    />
                    <span className="truncate text-base font-medium group-hover:text-[var(--color-primary)] transition-colors">
                      {v.user_display_name}
                    </span>
                  </a>
                ))
              : !isLoading && (
                  <p className="text-sm text-center text-[var(--color-text-secondary)] py-8">
                    No {activeTab === "upvote" ? "upvoters" : "downvoters"} yet.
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
                : voters.length > 0
                ? "You've reached the end"
                : ""}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
