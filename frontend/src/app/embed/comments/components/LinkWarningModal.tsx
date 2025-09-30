import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RiExternalLinkLine, RiAlertLine, RiCloseLine } from 'react-icons/ri';

interface LinkWarningModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProceed: () => void;
  url: string;
}

export const LinkWarningModal: React.FC<LinkWarningModalProps> = ({ isOpen, onClose, onProceed, url }) => {
  // check if URL domain is yaply.chat or a subdomain of yaply.chat and return null if it is
  try {
    const parsedUrl = new URL(url);
    const domain = parsedUrl.hostname;
    if (
      domain === "yaply.chat" ||
      domain.endsWith(".yaply.chat")
    ) {
      return null;
    }
  } catch {
    // If URL parsing fails, show the modal (could be a malformed URL)
  }
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[9999] p-4" // Highest z-index to ensure it's above everything
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-background p-5 sm:p-6 rounded-lg shadow-xl w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-text-primary flex items-center">
                <RiAlertLine className="mr-2 text-yellow-500" size={22}/> External Link
              </h2>
              <button
                onClick={onClose}
                className="text-text-secondary hover:text-text-primary p-1 rounded hover:bg-foreground-hover transition-colors duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/50"
                aria-label="Close"
              >
                <RiCloseLine size={24} />
              </button>
            </div>
            <p className="text-text-secondary mb-2 text-sm">
              You are about to navigate to an external website:
            </p>
            <div className="bg-foreground-hover p-2 rounded-md mb-4 break-all">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline text-sm"
                onClick={(e) => e.stopPropagation()} // Allow clicking this link if needed, though proceed is main action
              >
                {url}
              </a>
            </div>
            <p className="text-text-secondary mb-6 text-xs">
              Links are user-submitted. Proceed with caution. We are not responsible for the content of external sites.
            </p>
<div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium rounded-md transition-colors duration-150 ease-in-out text-text-primary bg-foreground hover:bg-border focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary/50 focus:ring-offset-background"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onProceed();
                  onClose();
                }}
                className="px-4 py-2 text-sm font-medium rounded-md transition-all duration-150 ease-in-out text-white bg-primary hover:bg-primary-hover hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary focus:ring-offset-background flex items-center"
              >
                Proceed <RiExternalLinkLine className="ml-1.5" size={16}/>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};