import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RiCloseLine } from 'react-icons/ri';

interface LinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (url: string, text: string) => void;
  textAreaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export const LinkModal: React.FC<LinkModalProps> = ({ isOpen, onClose, onSubmit, textAreaRef }) => {
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');

  useEffect(() => {
    if (isOpen && textAreaRef?.current) {
      const selection = textAreaRef.current.value.substring(
        textAreaRef.current.selectionStart,
        textAreaRef.current.selectionEnd
      );
      if (selection) {
        setText(selection);
      } else {
        setText(''); // Reset if no selection
      }
      setUrl(''); // Reset URL field
    }
  }, [isOpen, textAreaRef]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim() && text.trim()) {
      onSubmit(url, text);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-background p-5 sm:p-6 rounded-lg shadow-xl w-full max-w-md"
            onClick={(e) => e.stopPropagation()} // Prevent closing when clicking inside
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-text-primary">Insert Link</h2>
              <button
                onClick={onClose}
                className="text-text-secondary hover:text-text-primary p-1 rounded hover:bg-foreground-hover transition-colors duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-primary/50"
                aria-label="Close"
              >
                <RiCloseLine size={24} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <label htmlFor="link-url" className="block text-sm font-medium text-text-secondary mb-1">
                  URL
                </label>
                <input
                  type="url"
                  id="link-url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full p-2 border border-border rounded-md bg-input text-text-primary focus:ring-2 focus:ring-primary focus:border-primary"
                  required
                />
              </div>
              <div className="mb-6">
                <label htmlFor="link-text" className="block text-sm font-medium text-text-secondary mb-1">
                  Display Text
                </label>
                <input
                  type="text"
                  id="link-text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Visit our site"
                  className="w-full p-2 border border-border rounded-md bg-input text-text-primary focus:ring-2 focus:ring-primary focus:border-primary"
                  required
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium rounded-md transition-colors duration-150 ease-in-out text-text-primary bg-foreground hover:bg-border focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary/50 focus:ring-offset-background"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  className="px-4 py-2 text-sm font-medium rounded-md transition-all duration-150 ease-in-out text-white bg-primary hover:bg-primary-hover hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary focus:ring-offset-background"
                >
                  Insert
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};