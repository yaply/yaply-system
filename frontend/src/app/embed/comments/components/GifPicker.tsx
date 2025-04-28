import React, { useEffect, useRef, useState } from "react";
import Masonry from "react-masonry-css";
import clsx from "clsx";
import { useDebounce } from "../hooks/useDebounce"; // Adjust path if needed
import { motion, AnimatePresence } from 'framer-motion';
import { RiCloseLine, RiSearchLine, RiLoader4Line } from 'react-icons/ri'; // Added Loader icon

interface GifPickerProps {
  isGifPickerOpen: boolean;
  setIsGifPickerOpen: (value: boolean) => void;
  setSelectedGif: (value: string | null) => void;
  setHasAttachmentMainComment?: (value: boolean) => void;
  setHasAttachmentReply?: (value: boolean) => void;
  setIsSpoilerActive: (value: boolean) => void;
  setSelectedImage: (value: File | null) => void;
}

const GifPicker: React.FC<GifPickerProps> = ({
  isGifPickerOpen,
  setIsGifPickerOpen,
  setSelectedGif,
  setHasAttachmentMainComment,
  setHasAttachmentReply,
  setIsSpoilerActive,
  setSelectedImage,
}) => {
  const [gifResults, setGifResults] = useState<any[]>([]);
  const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({}); // Use object for loading state by ID
  const [isFetching, setIsFetching] = useState(false); // Overall fetching state
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 500);
  const popupRef = useRef<HTMLDivElement>(null);

  const fetchGifs = async (query: string) => {
    setIsFetching(true);
    setLoadingStates({}); // Reset individual loading states
    // Don't clear results immediately for a smoother search experience
    // setGifResults([]);
    const apiKey = process.env.NEXT_PUBLIC_TENOR_API_KEY;
    const endpoint = query
      ? `https://tenor.googleapis.com/v2/search?q=${encodeURIComponent(query)}&key=${apiKey}&limit=30&media_filter=tinygif` // Use tinygif
      : `https://tenor.googleapis.com/v2/featured?key=${apiKey}&limit=30&media_filter=tinygif`; // Use tinygif

    try {
        const res = await fetch(endpoint);
        if (!res.ok) throw new Error('Failed to fetch GIFs');
        const data = await res.json();
        const results = data.results || [];
        setGifResults(results);
        // Initialize loading states for new results
        const initialLoadingStates: Record<string, boolean> = {};
        results.forEach((gif: any) => {
            initialLoadingStates[gif.id] = true;
        });
        setLoadingStates(initialLoadingStates);
    } catch (error) {
        console.error("Error fetching GIFs:", error);
        setGifResults([]); // Clear results on error
        setLoadingStates({});
    } finally {
        setIsFetching(false);
    }
  };

  const handleImageLoad = (gifId: string) => {
    setLoadingStates((prev) => ({ ...prev, [gifId]: false }));
  };

  const handleImageError = (gifId: string, gifUrl: string) => {
    console.warn(`Failed to load GIF: ${gifUrl}`);
    setLoadingStates((prev) => ({ ...prev, [gifId]: false })); // Stop loading state on error
    // Optionally remove the broken GIF from results or show placeholder
  };

  const selectGif = (gifUrl: string) => {
    setSelectedImage(null);
    setSelectedGif(gifUrl);
    if (setHasAttachmentMainComment) setHasAttachmentMainComment(true);
    if (setHasAttachmentReply) setHasAttachmentReply(true);
    setIsSpoilerActive(false);
    setIsGifPickerOpen(false);
  };

  // Click outside handler
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setIsGifPickerOpen(false);
      }
    };
    if (isGifPickerOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isGifPickerOpen, setIsGifPickerOpen]);

  // Fetch initial/debounced GIFs
  useEffect(() => {
    if (isGifPickerOpen) {
      fetchGifs(debouncedQuery || ""); // Fetch featured if query is empty
    }
  }, [debouncedQuery, isGifPickerOpen]);

  // Breakpoints for Masonry
  const breakpointColumnsObj = {
    default: 3, // 3 columns by default
    640: 2    // 2 columns on 'sm' screens and up (Tailwind breakpoint)
  };

  return (
    <AnimatePresence>
      {isGifPickerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 backdrop-blur-sm" // Darker overlay, added blur
        >
          <motion.div
            ref={popupRef}
            initial={{ opacity: 0, y: 20 }} // Slide up animation
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="relative bg-background p-4 sm:p-5 w-full max-w-lg h-[90vh] max-h-[650px] rounded-lg shadow-2xl flex flex-col border border-border" // Slightly larger, softer radius, stronger shadow
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
              <h3 className="text-base font-semibold text-text-primary">Select GIF</h3>
              <button
                onClick={() => setIsGifPickerOpen(false)}
                className="text-text-secondary hover:text-text-primary hover:bg-foreground rounded-full p-1.5 transition-colors" // Slightly larger padding
                aria-label="Close GIF picker"
              >
                <RiCloseLine size={18} />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative mb-4"> {/* Increased margin */}
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none"> {/* Added pointer-events-none */}
                <RiSearchLine className="text-text-secondary" size={18} />
              </span>
              <input
                type="text"
                placeholder="Search Tenor GIFs..."
                className="w-full p-2.5 pl-10 border border-border rounded-md bg-foreground text-text-primary placeholder-text-secondary focus:ring-2 focus:ring-accent focus:border-accent transition duration-150 ease-in-out" // Slightly larger padding, rounded-md, focus:ring-2
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
               {/* Loading indicator for search */}
               {isFetching && (
                 <span className="absolute inset-y-0 right-0 flex items-center pr-3">
                   <RiLoader4Line className="animate-spin text-text-secondary" size={18} />
                 </span>
               )}
            </div>

            {/* GIF Results Area */}
            <div className="overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-border hover:scrollbar-thumb-text-secondary scrollbar-track-transparent pr-1.5"> {/* Adjusted scrollbar colors */}
              <Masonry
                breakpointCols={breakpointColumnsObj}
                className="flex -ml-1" // Negative margin to offset item padding
                columnClassName="pl-1 bg-clip-padding space-y-1" // Item padding and vertical space
              >
                {/* Render GIFs */}
                {gifResults.map((gif) => (
                  <div key={gif.id} className="w-full relative group rounded-md overflow-hidden cursor-pointer focus-within:ring-2 focus-within:ring-accent" // Added focus state
                       onClick={() => selectGif(gif.media_formats.tinygif.url)}
                       tabIndex={0} // Make it focusable
                       onKeyDown={(e) => e.key === 'Enter' && selectGif(gif.media_formats.tinygif.url)} // Keyboard selection
                  >
                    {/* Aspect ratio container for consistent loading height */}
                    <div style={{ paddingBottom: `${(gif.media_formats.tinygif.dims[1] / gif.media_formats.tinygif.dims[0]) * 100}%` }} />

                    {/* Loading Skeleton Overlay */}
                    {loadingStates[gif.id] && (
                      <div className="absolute inset-0 bg-foreground animate-pulse flex items-center justify-center">
                         <RiLoader4Line className="animate-spin text-text-secondary/50" size={24} />
                      </div>
                    )}

                    {/* Actual GIF Image */}
                    <img
                      src={gif.media_formats.tinygif.url}
                      alt={gif.content_description || "gif"}
                      className={clsx(
                        "absolute inset-0 w-full h-full object-cover transition-opacity duration-300",
                        loadingStates[gif.id] ? "opacity-0" : "opacity-100" // Fade in
                      )}
                      onLoad={() => handleImageLoad(gif.id)}
                      onError={() => handleImageError(gif.id, gif.media_formats.tinygif.url)}
                      loading="lazy" // Add lazy loading
                    />

                    {/* Subtle Hover Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-200 pointer-events-none" />
                  </div>
                ))}
              </Masonry>

              {/* No results / Initial Loading */}
              {!isFetching && gifResults.length === 0 && (
                  <p className="text-center text-text-secondary mt-8 text-sm">
                    {debouncedQuery ? `No GIFs found for "${debouncedQuery}".` : 'Search for GIFs or browse featured.'}
                  </p>
              )}
              {/* Show main loader only if fetching and no results yet */}
              {isFetching && gifResults.length === 0 && (
                 <div className="flex justify-center items-center h-32">
                    <RiLoader4Line className="animate-spin text-text-secondary" size={32} />
                 </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default GifPicker;