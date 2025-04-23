import { useState, useRef, useEffect } from 'react';
import { RiEyeLine, RiEyeOffLine, RiDeleteBinLine } from 'react-icons/ri';
import { motion } from 'framer-motion';
import { FormattingToolbar } from './FormattingToolbar';
import { UserData } from '../types';
import GifPicker from "./GifPicker";

interface CommentInputProps {
    onSubmit: (
        text: string,
        parentId?: number | null,
        attachment?: File | null, // Add attachment file
        attachmentIsSpoiler?: boolean // Add spoiler status
    ) => void;
    insertFormat: (format: string, parentId?: number | null, fileInputRef?: React.RefObject<HTMLInputElement | null> | undefined) => void;
    userData: UserData | null;
    setHasAttachmentMainComment: (value: boolean) => void;
    hasAttachmentMainComment: boolean;
    selectedGif: string | null;
    setSelectedGif: (value: string | null) => void;
    isGifPickerOpen: boolean;
    setIsGifPickerOpen: (value: boolean) => void;
    gifResults: any[];
    setGifResults: (value: any[]) => void;
    selectedImage: File | null;
    setSelectedImage: (value: File | null) => void;
}

export const CommentInput = ({ onSubmit, insertFormat, userData, setHasAttachmentMainComment, hasAttachmentMainComment, selectedGif, setSelectedGif, isGifPickerOpen, setIsGifPickerOpen, gifResults, setGifResults, selectedImage, setSelectedImage }: CommentInputProps) => {
    const [isSpoilerActive, setIsSpoilerActive] = useState(false);
    const [isTextareaFocused, setIsTextareaFocused] = useState(false);
    const [newComment, setNewComment] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);

    const removeImage = () => {
        setSelectedImage(null);
        setHasAttachmentMainComment(false);
        setIsSpoilerActive(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
          delete fileInputRef.current.dataset.spoiler;
        }
      };

    const toggleSpoilerImage = (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setIsSpoilerActive(prev => !prev);

      if (fileInputRef.current) {
        fileInputRef.current.dataset.spoiler = (!isSpoilerActive).toString();
      }

      if (selectedGif) {
        const gifElement = document.querySelector(`img[src="${selectedGif}"]`);
        if (gifElement) {
          (gifElement as HTMLImageElement).dataset.spoiler = (!isSpoilerActive).toString();
        }
      }
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
      
        if (!file.type.startsWith('image/')) {
          alert('Only image files are allowed.');
          return;
        }
      
        if (file.size > 5 * 1024 * 1024) {
          alert('Image must be under 5MB.');
          return;
        }
      
        setSelectedGif(null); // Clear any selected GIF
        setHasAttachmentMainComment(true);
        setSelectedImage(file);
      };

      const removeGif = () => {
        setSelectedGif(null);
        setHasAttachmentMainComment(false);
      };

    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

  const popupRef = useRef<Window | null>(null);
  const [popupClosed, setPopupClosed] = useState(false);

  const openLoginPopup = () => {
    const width = 400;
    const height = 500;
    const left = window.screenX + (window.innerWidth - width) / 2;
    const top = window.screenY + (window.innerHeight - height) / 2;

    const popup = window.open(
      `${window.location.origin}/auth/login`,
      "LoginPopup",
      `width=${width},height=${height},left=${left},top=${top}`
    );

    popupRef.current = popup;

    const interval = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(interval);
        setPopupClosed(true);
      }
    }, 500);
  };

  const handleLogout = () => {
    const logout = async () => {
      try {
        const response = await fetch(`${backendUrl}/api/auth/logout`, {
          method: "POST",
          credentials: "include", // Include cookies in the request
        });

        if (response.ok) {
          window.location.reload(); // Refresh the page on successful logout
        } else {
          const errorData = await response.json();
          alert(`Logout failed: ${errorData.message || "Unknown error"}`);
        }
      } catch (error) {
        console.error("Error during logout:", error);
        alert("An error occurred while logging out. Please try again.");
      }
    };

    logout();
  };

  useEffect(() => {
    if (popupClosed) {
      window.location.reload(); // Refresh page when popup is closed
    }
  }, [popupClosed]);

    
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Ensure user is logged in before submitting
    if (!userData) {
        alert("Please log in to post a comment.");
        openLoginPopup(); // Optionally open login popup
        return;
    }
    // Check if there's content (text or image)
    if (!newComment.trim() && !selectedImage && !selectedGif) return; // Check selectedImage directly

    // Pass attachment data to onSubmit
    onSubmit(
        newComment,
        null, // parentId is null for top-level comments
        selectedImage,
        isSpoilerActive
    );

    // Reset state after successful submission attempt
    setNewComment('');
    setIsTextareaFocused(false);
    setSelectedImage(null);
    setHasAttachmentMainComment(false);
    setIsSpoilerActive(false); // Reset spoiler state
    if (fileInputRef.current) {
      fileInputRef.current.value = ''; // Clear input
      delete fileInputRef.current.dataset.spoiler; // Clear spoiler dataset just in case
    }
};
    
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // Submit on Shift+Enter
        if (e.key === 'Enter' && e.shiftKey) {
            console.log("Triggered shortcut to post comment.");
            handleSubmit(e);
        }
        // Cancel on Escape
        else if (e.key === 'Escape') {
            e.preventDefault();
            setIsTextareaFocused(false);
            setNewComment('');
        }
    };
    
    // Add this handler to sync the textarea value with React state
    const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
        const textarea = e.target as HTMLTextAreaElement;
        setNewComment(textarea.value);
    };
    
    return (
        <form onSubmit={handleSubmit} className="mb-8 bg-gray-50 p-2 sm:p-4 rounded-lg shadow-sm w-full">
            <div className="flex items-start gap-2 sm:gap-3 w-full">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                    {userData && userData.userPfp ? (
                        <img 
                            src={userData.userPfp} 
                            alt="User Profile" 
                            className="w-full h-full rounded-full object-cover" 
                        />
                    ) : (
                        <span className="text-blue-600 font-semibold text-sm sm:text-base">??</span>
                    )}
                </div>
                <div className="flex-1 min-w-0">
                    <div className="relative">
                        <textarea
                            id="mainTextarea"
                            ref={textareaRef}
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            onInput={handleInput} // Add this handler to catch synthetic events
                            onFocus={() => setIsTextareaFocused(true)}
                            onKeyDown={handleKeyDown}
                            className={`w-full p-2 sm:p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 
                            focus:border-transparent resize-none transition-all duration-200 text-sm sm:text-base
                            text-gray-800 placeholder-gray-400
                            ${isTextareaFocused ? 'min-h-[100px] sm:min-h-[120px]' : 'min-h-[40px] sm:min-h-[60px]'}`}
                            placeholder="Write a comment..."
                            maxLength={1000}
                        />
                        {isTextareaFocused && (
                            <div className="absolute bottom-2 right-2 text-xs text-gray-400">
                                {newComment.length}/1000
                            </div>
                        )}
                        {/* Image Attachment Preview Box */}
                        <div id="attachment_main" className="mt-2">
                        {selectedImage && (
                        // Add group class for hover effect (optional now, but good practice)
                        <div className="group relative w-32 h-32 border rounded overflow-hidden">
                            <img
                                src={URL.createObjectURL(selectedImage)}
                                alt="Preview"
                                // Apply blur based on state, add transition
                                className={`object-cover w-full h-full transition-filter duration-200 ${isSpoilerActive ? 'blur-md' : 'blur-none'}`}
                            />
                            {/* Controls Container - Always visible */}
                            <div className="absolute top-1 right-1 flex items-center gap-1 p-0.5 bg-black/40 rounded transition-opacity duration-150">
                                {/* Spoiler Toggle Button */}
                                <button
                                    onClick={toggleSpoilerImage}
                                    type="button"
                                    className="p-1 text-white hover:bg-white/20 rounded transition-colors"
                                    title={isSpoilerActive ? "Remove spoiler tag" : "Mark as spoiler"}
                                >
                                    {/* Show different icon based on state */}
                                    {isSpoilerActive ? <RiEyeOffLine size={16} /> : <RiEyeLine size={16} />}
                                </button>
                                {/* Remove Button */}
                                <button
                                    onClick={removeImage}
                                    className="p-1 text-white hover:bg-white/20 rounded transition-colors"
                                    title="Remove attachment"
                                >
                                    <RiDeleteBinLine size={16} />
                                </button>
                            </div>
                        </div>
                        )}
                        {selectedGif && (
                        <div className="group relative w-32 h-32 border rounded overflow-hidden">
                            <img
                            src={selectedGif}
                            alt="Selected GIF"
                            className={`object-cover w-full h-full transition-filter duration-200 ${isSpoilerActive ? 'blur-md' : 'blur-none'}`}
                            />
                            <div className="absolute top-1 right-1 flex items-center gap-1 p-0.5 bg-black/40 rounded transition-opacity duration-150">
                                {/* Spoiler Toggle Button */}
                                <button
                                    onClick={toggleSpoilerImage}
                                    type="button"
                                    className="p-1 text-white hover:bg-white/20 rounded transition-colors"
                                    title={isSpoilerActive ? "Remove spoiler tag" : "Mark as spoiler"}
                                >
                                    {/* Show different icon based on state */}
                                    {isSpoilerActive ? <RiEyeOffLine size={16} /> : <RiEyeLine size={16} />}
                                </button>
                                {/* Remove Button */}
                                <button
                                    onClick={removeGif}
                                    className="p-1 text-white hover:bg-white/20 rounded transition-colors"
                                    title="Remove attachment"
                                >
                                    <RiDeleteBinLine size={16} />
                                </button>
                            </div>
                        </div>
                        )}
                        {/* Hidden File Input */}
                        <input
                            type="file"
                            accept="image/*"
                            ref={fileInputRef}
                            style={{ display: 'none' }}
                            onChange={handleImageChange}
                        />
                    </div>
                </div>
                    
                    <FormattingToolbar 
                        isVisible={isTextareaFocused} 
                        insertFormat={insertFormat}
                        parentId={null} // This is a top-level comment, so parentId is null
                        fileInputRef={fileInputRef ? fileInputRef : undefined}
                    />
                    
                    <motion.div 
    initial={false}
    animate={{ 
        height: isTextareaFocused ? 'auto' : 0,
        opacity: isTextareaFocused ? 1 : 0
    }}
    transition={{ duration: 0.2 }}
    className="overflow-visible"
>

{!userData ? (
    <div className="border-l-4 border-yellow-500 bg-yellow-50 p-4 rounded-lg flex items-center gap-4">
        <span className="text-yellow-500 font-bold text-xl">!</span>
        <p className="text-sm sm:text-base text-gray-800 flex-1">
            <strong>You must be logged in</strong> to post comments.
        </p>
        <button
            type="button"
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition text-sm sm:text-base"
            onClick={openLoginPopup}
        >
            Login
        </button>
    </div>
) : (
    <div className="flex justify-end">
        <button
            type="button"
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition text-sm sm:text-base"
            onClick={handleLogout}
        >
            Logout
        </button>
    </div>
)}

    <div className="flex flex-col sm:flex-row sm:justify-between pt-2 gap-2">
        {/* Add keyboard shortcut hint - only visible on sm screens and up */}
        <div className="hidden sm:flex text-xs text-gray-500 items-center">
            <span>Press </span>
            <kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-gray-100 border border-gray-300 rounded">Shift</kbd>
            <span>+</span>
            <kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-gray-100 border border-gray-300 rounded">Enter</kbd>
            <span> to submit</span>
        </div>

        <div className="flex gap-2 justify-end">
            <button 
                type="button"
                onClick={() => {
                    setIsTextareaFocused(false);
                    setNewComment('');
                }}
                className="px-2 sm:px-3 py-1 sm:py-2 text-gray-600 hover:text-gray-800 font-medium text-sm"
            >
                Cancel
            </button>
            <button 
                type="submit"
                className="px-2 sm:px-3 py-1 sm:py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={(!newComment.trim() && !hasAttachmentMainComment) || !userData}
            >
                Post Comment
            </button>
        </div>
    </div>
</motion.div>
                </div>
            </div>
            {isGifPickerOpen && <GifPicker
  setSelectedGif={setSelectedGif}
  isGifPickerOpen={isGifPickerOpen}
  setIsGifPickerOpen={setIsGifPickerOpen}
  setSelectedImage={setSelectedImage}
  setHasAttachmentMainComment={setHasAttachmentMainComment}
  setIsSpoilerActive={setIsSpoilerActive}
/>}
        </form>


    );


      };