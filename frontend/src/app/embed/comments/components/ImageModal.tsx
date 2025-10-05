import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Share2, ExternalLink, X } from 'lucide-react'; // Import icons
import Image from 'next/image';

interface ImageModalProps {
  imageUrl: string | null;
  onClose: () => void;
}

export const ImageModal: React.FC<ImageModalProps> = ({ imageUrl, onClose }) => {

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // --- Action Handlers ---

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent modal close
    if (!imageUrl) return;
  
    try {
      const response = await fetch(imageUrl, { mode: 'cors' }); // CORS required
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
  
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = imageUrl.split('/').pop() || 'download';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  
      URL.revokeObjectURL(blobUrl); // Clean up
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent modal close
    if (!imageUrl) return;
    copyLinkFallback(); // Directly call the copy function
  };

  const copyLinkFallback = () => {
     if (!imageUrl) return;
     navigator.clipboard.writeText(imageUrl).then(() => {
       alert('Link copied to clipboard!'); // Simple feedback
     }).catch(err => {
       console.error('Failed to copy link:', err);
       alert('Failed to copy link.');
     });
  }

  const handleOpenNewTab = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent modal close
    if (!imageUrl) return;
    window.open(imageUrl, '_blank', 'noopener,noreferrer');
  };

  // --- Render ---

  return (
    <AnimatePresence>
      {imageUrl && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4 backdrop-blur-sm"
          onClick={onClose} // Close on backdrop click remains
        >
          {/* Content Wrapper (Image + Controls) */}
          <motion.div
            key="modal-content-wrapper"
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            transition={{ type: 'spring', stiffness: 260, damping: 25 }}
            className="relative flex flex-col items-center max-w-full max-h-full"
            onClick={(e) => e.stopPropagation()} // Prevent closing when clicking image/controls
          >
            {/* Image */}
            <div className="relative max-w-[90vw] max-h-[85vh] mb-4">
              <Image
                src={imageUrl}
                alt="Enlarged attachment"
                width={1200}
                height={800}
                unoptimized
                className="block max-w-[90vw] max-h-[85vh] object-contain rounded-lg shadow-2xl w-auto h-auto"
                priority
              />
            </div>

            {/* Control Bar */}
            <motion.div
              // Animate controls slightly after image
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.2 }}
              className="flex items-center gap-3 bg-black/60 backdrop-blur-sm rounded-full px-4 py-2 shadow-lg"
            >
              {/* Download Button */}
              <button
                onClick={handleDownload}
                className="text-gray-200 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10"
                title="Download Image"
              >
                <Download size={20} />
              </button>

              {/* Open in New Tab Button */}
              <button
                onClick={handleOpenNewTab}
                className="text-gray-200 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10"
                title="Open in New Tab"
              >
                <ExternalLink size={20} />
              </button>

              {/* Share Button */}
              <button
                onClick={handleShare}
                className="text-gray-200 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10"
                title="Share"
              >
                <Share2 size={20} />
              </button>

              {/* Separator */}
              <div className="w-px h-5 bg-white/20"></div>

              {/* Close Button */}
              <button
                onClick={onClose}
                className="text-gray-200 hover:text-white transition-colors p-1.5 rounded-full hover:bg-white/10"
                title="Close (Esc)"
              >
                <X size={22} />
              </button>
            </motion.div>
            {/* Removed the old absolute positioned close button */}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};