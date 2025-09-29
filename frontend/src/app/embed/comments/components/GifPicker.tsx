import React, { useEffect, useRef, useState } from "react";
import Masonry from "react-masonry-css";
import clsx from "clsx";
import Image from "next/image";
import { useDebounce } from "../hooks/useDebounce"; // Adjust path if needed
import { motion, AnimatePresence } from 'framer-motion';
import { RiCloseLine, RiSearchLine, RiLoader4Line } from 'react-icons/ri'; // Added Loader icon

// Define types for GIF data structure
interface GifMediaFormat {
  url: string;
  duration?: number;
  preview?: string;
  dims?: [number, number];
  size?: number;
}

interface GifMediaFormats {
  tinygif: GifMediaFormat;
  gif?: GifMediaFormat;
  mp4?: GifMediaFormat;
  webm?: GifMediaFormat;
}

interface GifResult {
  id: string;
  content_description?: string;
  media_formats: GifMediaFormats;
  created?: number;
  hasaudio?: boolean;
  tags?: string[];
}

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
  const [gifResults, setGifResults] = useState<GifResult[]>([]);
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
        results.forEach((gif: GifResult) => {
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
          className="fixed inset-0 z-50 bg-overlay flex items-center justify-center p-4 backdrop-blur-sm" 
        >
          <motion.div
            ref={popupRef}
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            // Use popover variables for background, border, and shadow
            className="relative bg-popover p-4 sm:p-5 w-full max-w-lg h-[90vh] max-h-[650px] rounded-lg shadow-popover flex flex-col border border-popover-border" 
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-popover-border">
              <h3 className="text-lg font-semibold text-popover-foreground">Select GIF</h3>
              <button
                onClick={() => setIsGifPickerOpen(false)}
                // Changed rounded-full to rounded and p-1.5 to p-1
                className="text-popover-foreground/70 hover:text-popover-foreground hover:bg-popover-hover rounded p-1 transition-colors" 
                aria-label="Close GIF picker"
              >
                <RiCloseLine size={20} />
              </button>
            </div>

            {/* Search Input */}
            <div className="relative mb-4"> 
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none"> 
                {/* Use popover-foreground for search icon */}
                <RiSearchLine className="text-popover-foreground/60" size={18} />
              </span>
              <input
                type="text"
                placeholder="Search Tenor GIFs..."
                // Use input variables for styling
                className="w-full p-2.5 pl-10 border border-input-border rounded-md bg-input text-input-foreground placeholder-input-placeholder focus:ring-2 focus:ring-primary focus:border-primary transition duration-150 ease-in-out" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
               {/* Loading indicator for search */}
               {isFetching && (
                 <span className="absolute inset-y-0 right-0 flex items-center pr-3">
                   {/* Use popover-foreground for loader */}
                   <RiLoader4Line className="animate-spin text-popover-foreground/60" size={18} />
                 </span>
               )}
            </div>

            {/* GIF Results Area */}
            {/* Use scrollbar variables */}
            <div className="overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-scrollbar-thumb hover:scrollbar-thumb-scrollbar-thumb-hover scrollbar-track-scrollbar-track pr-1.5 -mr-1.5"> {/* Negative margin to hide default scrollbar if thin doesn't hide it fully */}
              <Masonry
                breakpointCols={breakpointColumnsObj}
                className="flex -ml-2" // Adjusted margin for item spacing
                columnClassName="pl-2 bg-clip-padding space-y-2" // Adjusted padding and space
              >
                {/* Render GIFs */}
                {gifResults.map((gif) => (
                  // Use primary for focus ring
                  <div key={gif.id} className="w-full relative group rounded-md overflow-hidden cursor-pointer focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-popover focus-within:ring-primary" 
                       onClick={() => selectGif(gif.media_formats.tinygif.url)}
                       tabIndex={0} 
                       onKeyDown={(e) => e.key === 'Enter' && selectGif(gif.media_formats.tinygif.url)} 
                  >
                    {/* Aspect ratio container for consistent loading height */}
                    <div style={{ 
                      paddingBottom: gif.media_formats.tinygif.dims 
                        ? `${(gif.media_formats.tinygif.dims[1] / gif.media_formats.tinygif.dims[0]) * 100}%` 
                        : '100%' // Fallback to square aspect ratio
                    }} />

                    {/* Loading Skeleton Overlay */}
                    {loadingStates[gif.id] && (
                      // Use popover-hover for skeleton bg, popover-foreground for icon
                      <div className="absolute inset-0 bg-popover-hover animate-pulse flex items-center justify-center rounded-md">
                         <RiLoader4Line className="animate-spin text-popover-foreground/40" size={24} />
                      </div>
                    )}

                    {/* Actual GIF Image */}
                    <Image
                      src={gif.media_formats.tinygif.url}
                      alt={gif.content_description || "gif"}
                      fill
                      unoptimized
                      sizes="(max-width: 768px) 50vw, 33vw"
                      className={clsx(
                        "object-cover transition-opacity duration-300 rounded-md", // Added rounded-md here too
                        loadingStates[gif.id] ? "opacity-0" : "opacity-100" 
                      )}
                      onLoad={() => handleImageLoad(gif.id)}
                      onError={() => handleImageError(gif.id, gif.media_formats.tinygif.url)}
                    />

                    {/* Subtle Hover Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/20 to-transparent opacity-0 group-hover:opacity-100 group-focus:opacity-100 transition-opacity duration-200 pointer-events-none rounded-md" />
                  </div>
                ))}
              </Masonry>

              {/* No results / Initial Loading */}
              {!isFetching && gifResults.length === 0 && (
                  // Use popover-foreground for text
                  <p className="text-center text-popover-foreground/80 mt-8 text-sm">
                    {debouncedQuery ? `No GIFs found for "${debouncedQuery}".` : 'Search for GIFs or browse featured.'}
                  </p>
              )}
              {/* Show main loader only if fetching and no results yet */}
              {isFetching && gifResults.length === 0 && (
                 <div className="flex justify-center items-center h-32">
                    {/* Use popover-foreground for loader */}
                    <RiLoader4Line className="animate-spin text-popover-foreground/80" size={32} />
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