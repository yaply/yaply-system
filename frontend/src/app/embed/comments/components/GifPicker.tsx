import React, { useEffect, useRef, useState } from "react";
import Masonry from "react-masonry-css";
import clsx from "clsx";
import { useDebounce } from "../hooks/useDebounce"; // Adjust path if needed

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
  const [loadingStates, setLoadingStates] = useState<boolean[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 500);
  const popupRef = useRef<HTMLDivElement>(null);

  const fetchGifs = async (query: string) => {
    const apiKey = process.env.NEXT_PUBLIC_TENOR_API_KEY;
    const endpoint = query
      ? `https://tenor.googleapis.com/v2/search?q=${query}&key=${apiKey}&limit=30`
      : `https://tenor.googleapis.com/v2/featured?key=${apiKey}&limit=30`;

    const res = await fetch(endpoint);
    const data = await res.json();
    setGifResults(data.results);
    setLoadingStates(Array(data.results.length).fill(true));
  };

  const selectGif = (gifUrl: string) => {
    setSelectedImage(null);
    setSelectedGif(gifUrl);
    if (setHasAttachmentMainComment) setHasAttachmentMainComment(true);
    if (setHasAttachmentReply) setHasAttachmentReply(true);
    setIsSpoilerActive(false);
    setIsGifPickerOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popupRef.current && !popupRef.current.contains(e.target as Node)) {
        setIsGifPickerOpen(false);
      }
    };
    if (isGifPickerOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      fetchGifs("");
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isGifPickerOpen]);

  useEffect(() => {
    if (isGifPickerOpen) {
      fetchGifs(debouncedQuery);
    }
  }, [debouncedQuery, isGifPickerOpen]);

  if (!isGifPickerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center">
      <div
        ref={popupRef}
        className="relative bg-white p-4 w-[400px] h-[80vh] rounded-lg shadow-lg flex flex-col overflow-hidden"
      >
        {/* Close Button */}
        <button
          onClick={() => setIsGifPickerOpen(false)}
          className="absolute top-2 right-2 text-black hover:text-gray-600"
        >
          ×
        </button>

        {/* Search Input */}
        <input
          type="text"
          placeholder="Search GIFs..."
          className="w-full p-2 border border-gray-300 rounded mb-2 text-black"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        {/* GIF Results */}
        <div className="overflow-y-auto pr-1" style={{ flex: 1 }}>
          <Masonry
            breakpointCols={3}
            className="flex gap-2"
            columnClassName="space-y-2"
          >
            {gifResults.map((gif, index) => (
              <div key={gif.id} className="w-full">
                {loadingStates[index] && (
                  <div className="bg-gray-200 animate-pulse rounded h-[100px] w-full" />
                )}
                <img
                  src={gif.media_formats.tinygif.url}
                  alt="gif"
                  className={clsx(
                    "cursor-pointer rounded hover:opacity-80 w-full",
                    loadingStates[index] ? "hidden" : "block"
                  )}
                  onClick={() => selectGif(gif.media_formats.tinygif.url)}
                  onLoad={() => {
                    setLoadingStates((prev) => {
                      const newState = [...prev];
                      newState[index] = false;
                      return newState;
                    });
                  }}
                />
              </div>
            ))}
          </Masonry>
        </div>
      </div>
    </div>
  );
};

export default GifPicker;
