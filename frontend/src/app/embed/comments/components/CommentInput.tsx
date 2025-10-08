import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Image from 'next/image';
import { RiEyeLine, RiEyeOffLine, RiDeleteBinLine, RiArrowDownSLine, RiLogoutBoxRLine, RiSettings3Line } from 'react-icons/ri';
import { motion, AnimatePresence } from 'framer-motion';
import { FormattingToolbar } from './FormattingToolbar';
import { UserData, GifResult } from '../types';
import GifPicker from "./GifPicker";

interface CommentInputProps {
    onSubmit: (
        text: string,
        parentId?: number | null,
        attachment?: File | null, // Add attachment file
        attachmentIsSpoiler?: boolean // Add spoiler status
    ) => void;
    insertFormat: (format: string, parentId?: number | null, fileInputRef?: React.RefObject<HTMLInputElement | null> | undefined, textAreaRef?: React.RefObject<HTMLTextAreaElement | null>, isCompleteMarkdown?: boolean) => void;
    userData: UserData | null;
    setHasAttachmentMainComment: (value: boolean) => void;
    hasAttachmentMainComment: boolean;
    selectedGif: string | null;
    setSelectedGif: (value: string | null) => void;
    isGifPickerOpen: boolean;
    setIsGifPickerOpen: (value: boolean) => void;
    gifResults: GifResult[];
    selectedImage: File | null;
    setSelectedImage: (value: File | null) => void;
    mentionableUsers: string[];
    setMentionableUsers: (value: string[]) => void;
    handleFetchGifs: (query: string) => Promise<void>;
    moderatorWarning?: {
        reason: string;
        moderator: string;
        timestamp: string;
    } | null;
}

export const CommentInput = ({ onSubmit, insertFormat, userData, setHasAttachmentMainComment, hasAttachmentMainComment, selectedGif, setSelectedGif, isGifPickerOpen, setIsGifPickerOpen, gifResults, selectedImage, setSelectedImage, mentionableUsers, handleFetchGifs }: CommentInputProps) => {
    const [isSpoilerActive, setIsSpoilerActive] = useState(false);
    const [isTextareaFocused, setIsTextareaFocused] = useState(false);
    const [newComment, setNewComment] = useState('');
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const NEXT_PUBLIC_LANDING_PAGE_URL = process.env.NEXT_PUBLIC_LANDING_PAGE_URL;

    const [isDropdownOpen, setIsDropdownOpen] = useState(false); // State for logout dropdown
    const dropdownRef = useRef<HTMLDivElement>(null); // Ref for the dropdown menu
    const triggerRef = useRef<HTMLButtonElement>(null); // Ref for the dropdown trigger (user name)

    const fileInputRef = useRef<HTMLInputElement>(null);

    const initialWarnings = userData?.warnings || [];

    const [, setShouldOpenBroadcastChannel] = useState(false);

    const [warnings, setWarnings] = useState(initialWarnings);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isWarningOpen, setIsWarningOpen] = useState(false);
    const [warningsToShow, setWarningsToShow] = useState<boolean>(
        !!userData?.warnings && userData.warnings.length > 0
    );
    const warningRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        setWarnings(userData?.warnings || []);
        setWarningsToShow(!!userData?.warnings && userData.warnings.length > 0);
    }, [userData])

    const handleAcknowledge = async (warningToRemove: typeof initialWarnings[0]) => {
        const accessToken = localStorage.getItem('access_token');
        const headers: Record<string, string> = {
            "Content-Type": "application/json"
        };
        
        if (accessToken) {
            headers["Authorization"] = `Bearer ${accessToken}`;
        }

        await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/user/read_warn`, {
            method: "POST",
            headers,
            body: JSON.stringify({ warn_id: warningToRemove.id })
        });

        const updatedWarnings = warnings.filter((_, i) => i !== currentIndex);
        setWarnings(updatedWarnings);

        // If there are still warnings, go to next; otherwise, close
        if (updatedWarnings.length > 0) {
            setCurrentIndex((prev) => (prev >= updatedWarnings.length ? updatedWarnings.length - 1 : prev));
        } else {
            setWarningsToShow(false);
        }
    };

    const nextWarning = useCallback(() => {
        if (currentIndex < warnings.length - 1) setCurrentIndex(currentIndex + 1);
    }, [currentIndex, warnings.length]);

    const prevWarning = useCallback(() => {
        if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
    }, [currentIndex]);

    const currentWarning = warnings[currentIndex];

    const [currentMentionList, setCurrentMentionList] = useState<string[]>([]);
    const [forceMentionList, setForceMentionList] = useState<boolean>(false);
    
    // Memoize the mention filtering logic to avoid recalculating on every render
    const filteredMentionableUsers = useMemo(() => {
        if (!newComment) return [];
        
        const textareaElement = textareaRef.current;
        if (!textareaElement) return [];

        let cursorPosition = textareaElement.selectionStart;
        if (forceMentionList) {
            cursorPosition += 1;
        }

        const textBeforeCursor = newComment.slice(0, cursorPosition);
        const mentionMatch = textBeforeCursor.match(/@([a-zA-Z0-9]*)$/);
        
        if (mentionMatch || forceMentionList) {
            const searchTerm = mentionMatch?.[1].toLowerCase();
            return mentionableUsers
                .filter(user => {
                    const [displayName, userName] = user.split(":::");
                    return (
                        displayName.toLowerCase().includes(searchTerm || "") ||
                        userName.toLowerCase().includes(searchTerm || "")
                    );
                })
                .slice(0, 3); // Limit to 3 users
        }
        return [];
    }, [newComment, mentionableUsers, forceMentionList]);

    useEffect(() => {
        const handleMentionList = () => {
            if (!textareaRef.current) return;

            let cursorPosition = textareaRef.current.selectionStart;

            if (forceMentionList) {
                cursorPosition += 1;
            }

            if (newComment.length === 0 && forceMentionList) {
                const updatedText = newComment.slice(0, cursorPosition) + '@' + newComment.slice(cursorPosition);
                setNewComment(updatedText);
            }

            const textBeforeCursor = newComment.slice(0, cursorPosition);
            const mentionMatch = textBeforeCursor.match(/@([a-zA-Z0-9]*)$/);

            if (mentionMatch || forceMentionList) {
                setCurrentMentionList(filteredMentionableUsers);
                setForceMentionList(false);
            } else {
                setCurrentMentionList([]);
            }
        };

        handleMentionList();

        const handleClickOutside = (event: MouseEvent) => {
            if (
                textareaRef.current &&
                !textareaRef.current.contains(event.target as Node)
            ) {
                setCurrentMentionList([]);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Backspace" && textareaRef.current) {
                const cursorPosition = textareaRef.current.selectionStart;
                const textBeforeCursor = newComment.slice(0, cursorPosition);
                const mentionMatch = textBeforeCursor.match(/@[^ ]*$/);

                if (mentionMatch) {
                    const mentionStart = textBeforeCursor.lastIndexOf("@");
                    const updatedText =
                        newComment.slice(0, mentionStart) +
                        newComment.slice(cursorPosition);
                    setNewComment(updatedText);

                    // Prevent default backspace behavior
                    event.preventDefault();
                }
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        const currentTextarea = textareaRef.current;
        currentTextarea?.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            currentTextarea?.removeEventListener("keydown", handleKeyDown);
        };
    }, [newComment, filteredMentionableUsers, forceMentionList]); // Removed textareaRef dependency

    const handleMentionClick = useCallback((user: string) => {
        if (!textareaRef.current) {
            return;
        }

        const [, userName] = user.split(":::"); // Ignore displayName

        const cursorPosition = textareaRef.current.selectionStart;

        const textBeforeCursor = newComment.slice(0, cursorPosition);
        const textAfterCursor = newComment.slice(cursorPosition);

        const updatedText =
            textBeforeCursor.replace(/@([a-zA-Z0-9]*)$/, `@${userName} `) +
            textAfterCursor;

        setNewComment(updatedText);
        setCurrentMentionList([]);

        // Move the cursor to the end of the inserted username
        setTimeout(() => {
            if (textareaRef.current) {
                textareaRef.current.selectionStart = textareaRef.current.selectionEnd = cursorPosition + userName.length + 2;
                textareaRef.current.focus();
            }
        }, 0);
    }, [newComment]);

    const removeImage = useCallback(() => {
        setSelectedImage(null);
        setHasAttachmentMainComment(false);
        setIsSpoilerActive(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
          delete fileInputRef.current.dataset.spoiler;
        }
    }, [setSelectedImage, setHasAttachmentMainComment]);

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

    const compressImage = (file: File, quality = 0.7): Promise<File> => {
        return new Promise((resolve, reject) => {
            const img = new window.Image();
            img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject(new Error('Cannot get canvas context'));
            ctx.drawImage(img, 0, 0);

            canvas.toBlob(
                (blob) => {
                if (!blob) return reject(new Error('Canvas is empty'));
                const compressedFile = new File([blob], file.name, { type: 'image/jpeg' });
                resolve(compressedFile);
                },
                'image/jpeg',
                quality // lower quality = smaller file
            );
            };
            img.onerror = reject;
            img.src = URL.createObjectURL(file);
        });
    };

    const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            alert('Only image files are allowed.');
            return;
        }

        // Compress if the file is too big
        let processedFile = file;
        const MAX_SIZE_MB = 5;
        if (file.size > MAX_SIZE_MB * 1024 * 1024) {
            try {
            processedFile = await compressImage(file, 0.7);
            } catch (err) {
            console.error('Image compression failed', err);
            alert('Failed to process image. Try a smaller one.');
            return;
            }
        }

        setSelectedGif(null);
        setHasAttachmentMainComment(true);
        setSelectedImage(processedFile);
    };

      const removeGif = () => {
        setSelectedGif(null);
        setHasAttachmentMainComment(false);
      };

  const popupRef = useRef<Window | null>(null);
  const [popupClosed, setPopupClosed] = useState(false);
  const intervalRef = useRef<number | null>(null);

  const openLoginPopup = () => {
    // ${window.location.origin}/auth/login

    if (window.parent !== window) {
        // We're inside an iframe
        window.parent.postMessage(
            {
            type: "OPEN_LOGIN",
            url: `${window.location.origin}/auth/login?nopopup=true`,
            },
            "*"
        );
        return;
    }

    const width = 400;
    const height = 500;
    const left = window.screenX + (window.innerWidth - width) / 2;
    const top = window.screenY + (window.innerHeight - height) / 2;

    const popup = window.open(
      `${window.location.origin}/auth/login`,
      "LoginPopup",
      `width=${width},height=${height},left=${left},top=${top},noopener=no`
    );

    setShouldOpenBroadcastChannel(true);

    popupRef.current = popup;

    // Independently track if popup was closed
    intervalRef.current = window.setInterval(() => {
      if (!popup || popup.closed) {
        setPopupClosed(true);
      }
    }, 1000);
  };

    useEffect(() => {
        const bc = new BroadcastChannel("auth_channel");
        console.log("BroadcastChannel opened, waiting for messages...");

        bc.onmessage = (event) => {
            const { accessToken, refreshToken } = event.data;
            console.log("Tokens received from BroadcastChannel:", { accessToken, refreshToken });
            localStorage.setItem("access_token", accessToken);
            localStorage.setItem("refresh_token", refreshToken);
            window.location.reload();
        };

        return () => window.location.reload();
    }, []); // 👈 no dependencies — only runs once

  const handleLogout = () => {
    const logout = async () => {
      try {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.reload();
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

  const toggleDropdown = () => {
    setIsDropdownOpen(prev => !prev);
};

// --- Click Outside Dropdown ---
    useEffect(() => {
        if (!isDropdownOpen && !isWarningOpen) return;

        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node) &&
                triggerRef.current &&
                !triggerRef.current.contains(event.target as Node)
            ) {
                setIsDropdownOpen(false);
            }
            if (
                warningRef.current &&
                !warningRef.current.contains(event.target as Node)
            ) {
                setIsWarningOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isDropdownOpen, isWarningOpen]);
    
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
        // --- Main Form Container ---
        <form onSubmit={handleSubmit} className="mb-8 bg-foreground p-3 sm:p-4 rounded-lg shadow w-full border border-border"> {/* Changed bg, added border */}

            {/* --- Top Row: Avatar and Login/User Info --- */}
            <div className="flex items-center gap-2 sm:gap-3 mb-3">
                {/* Avatar */}
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-foreground-hover flex items-center justify-center flex-shrink-0">
                    {userData?.userPfp ? (
                        <Image
                            src={userData.userPfp}
                            alt="User Profile"
                            width={40}
                            height={40}
                            className="w-full h-full rounded-full object-cover"
                        />
                    ) : (
                        <span className="text-text-secondary font-semibold text-sm sm:text-base">??</span> // Adjusted color
                    )}
                </div>

                {/* Conditional Login Button or User Dropdown */}
                <div className="flex-1 min-w-0 relative"> {/* Added relative positioning */}
                    {!userData ? (
                        // Logged Out State
                        <button
                            type="button"
                            onClick={openLoginPopup}
                            className="px-4 py-1.5 bg-primary text-white rounded-md hover:opacity-90 transition text-sm font-medium"
                        >
                            Login to Comment
                        </button>
                    ) : (
                        // Logged In State
                        <div className="flex items-center gap-2">
                            <div>
                                <button
                                    ref={triggerRef}
                                    type="button"
                                    onClick={toggleDropdown}
                                    className="flex items-center gap-1 text-sm font-medium text-text-primary hover:text-text-primary/80 p-1 rounded"
                                >
                                    <span>{userData.userDisplayName}</span>
                                    <RiArrowDownSLine className={`transition-transform duration-200 ${isDropdownOpen ? 'rotate-180' : ''}`} />
                                </button>

                                {/* Dropdown Menu */}
                                <AnimatePresence>
                                    {isDropdownOpen && (
                                        <motion.div
                                            ref={dropdownRef}
                                            initial={{ opacity: 0, y: -5 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -5 }}
                                            transition={{ duration: 0.15 }}
                                            className="absolute top-full left-0 mt-1 w-26 bg-foreground rounded-md shadow-lg border border-border z-10 overflow-hidden"
                                        >
                                            {/* Settings Button */}
                                            <a
                                                href={`${NEXT_PUBLIC_LANDING_PAGE_URL}/settings`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                onClick={() => setIsDropdownOpen(false)}
                                                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-text-primary hover:bg-foreground-hover transition-colors cursor-default"
                                            >
                                                <RiSettings3Line />
                                                <span>Settings</span>
                                            </a>
                                            {/* Logout Button */}
                                            <button
                                                onClick={() => {
                                                    handleLogout();
                                                    setIsDropdownOpen(false);
                                                }}
                                                className="flex items-center gap-2 w-full px-3 py-2 text-sm text-red-600 dark:text-red-500 hover:bg-foreground-hover transition-colors cursor-default"
                                            >
                                                <RiLogoutBoxRLine />
                                                <span>Logout</span>
                                            </button>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            {/* Warning Symbol */}
                            {warningsToShow && (
                                <div className="relative" ref={warningRef}>
                                <button
                                    onClick={() => setIsWarningOpen(!isWarningOpen)}
                                    className="flex items-center justify-center p-1.5 hover:bg-foreground-hover rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50 group"
                                    aria-label="Moderator warning"
                                    title="Moderator warning - click to view"
                                >
                                    <svg
                                    className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 group-hover:text-amber-600 transition-colors"
                                    fill="currentColor"
                                    viewBox="0 0 20 20"
                                    >
                                    <path
                                        fillRule="evenodd"
                                        d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                                        clipRule="evenodd"
                                    />
                                    </svg>
                                </button>

                                <AnimatePresence>
                                    {isWarningOpen && currentWarning && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                        transition={{ duration: 0.15 }}
                                        className="absolute top-full right-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] bg-background border border-border rounded-lg shadow-xl overflow-hidden z-30"
                                    >
                                        {/* Header */}
                                        <div className="bg-amber-50 dark:bg-amber-950/30 px-3 sm:px-4 py-2.5 sm:py-3 border-b border-border">
                                        <div className="flex items-center gap-2 sm:gap-3">
                                            <div className="w-6 h-6 sm:w-8 sm:h-8 bg-amber-100 dark:bg-amber-900/40 rounded-full flex items-center justify-center">
                                            <svg
                                                className="w-3 h-3 sm:w-4 sm:h-4 text-amber-600 dark:text-amber-500"
                                                fill="currentColor"
                                                viewBox="0 0 20 20"
                                            >
                                                <path
                                                fillRule="evenodd"
                                                d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                                                clipRule="evenodd"
                                                />
                                            </svg>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                            <h3 className="text-xs sm:text-sm font-semibold text-text-primary truncate">
                                                Moderator Warning
                                            </h3>
                                            <p className="text-xs text-text-secondary truncate">
                                                From: {currentWarning.is_automatic ? "Automatic" : currentWarning.issued_by?.user_display_name} • {new Date(currentWarning.created_at).toLocaleDateString()}
                                            </p>
                                            </div>
                                        </div>
                                        </div>

                                        {/* Content */}
                                        <div className="p-3 sm:p-4">
                                        <p className="text-xs sm:text-sm text-text-secondary leading-relaxed mb-3 sm:mb-4">
                                            {currentWarning.reason}
                                        </p>

                                        {/* Buttons */}
                                        <div className="flex flex-col sm:flex-row gap-2 mb-2">
                                            <button
                                            onClick={() => handleAcknowledge(currentWarning)}
                                            className="flex-1 px-3 py-2 text-xs sm:text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:ring-offset-1 focus:ring-offset-background"
                                            >
                                            Acknowledge & Dismiss
                                            </button>
                                            <button
                                            onClick={() => setIsWarningOpen(false)}
                                            className="px-3 py-2 text-xs sm:text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-foreground-hover rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-1 focus:ring-offset-background"
                                            >
                                            Close
                                            </button>
                                        </div>

                                        {/* Pagination */}
                                        <div className="flex justify-between items-center text-xs text-text-secondary">
                                            <button
                                            onClick={prevWarning}
                                            disabled={currentIndex === 0}
                                            className="hover:underline disabled:opacity-50"
                                            >
                                            ← Previous
                                            </button>
                                            <span>
                                            {currentIndex + 1} of {warnings.length}
                                            </span>
                                            <button
                                            onClick={nextWarning}
                                            disabled={currentIndex === warnings.length - 1}
                                            className="hover:underline disabled:opacity-50"
                                            >
                                            Next →
                                            </button>
                                        </div>
                                        </div>
                                    </motion.div>
                                    )}
                                </AnimatePresence>
                                </div>
                            )}
                        </div>
                    )}
                </div>
                </div>

            {/* --- Textarea and Controls (Only if logged in) --- */}
            {userData && (
                <div className="flex items-start gap-2 sm:gap-3 w-full">
                    {/* Spacer to align with avatar */}
                    <div className="w-8 sm:w-10 flex-shrink-0"></div>

                    {/* Textarea container */}
                    <div className="flex-1 min-w-0">
                        <div className="relative">
                            <textarea
                                id="mainTextarea"
                                ref={textareaRef}
                                value={newComment}
                                onChange={(e) => setNewComment(e.target.value)}
                                onInput={handleInput}
                                onFocus={() => setIsTextareaFocused(true)}
                                onKeyDown={handleKeyDown}
                                className={`w-full p-2 sm:p-3 border border-border bg-background rounded-lg focus:ring-1 focus:ring-blue-500
                                focus:border-blue-500 resize-none transition-all duration-200 text-sm sm:text-base
                                text-text-primary placeholder-placeholder
                                ${isTextareaFocused ? 'min-h-[100px] sm:min-h-[120px]' : 'min-h-[40px] sm:min-h-[60px]'}`}
                                placeholder="Write a comment..."
                                maxLength={1000}
                            />
                            {currentMentionList.length > 0 && (
                                    <div className="absolute bg-foreground border border-border rounded shadow-md bottom-full mb-1 z-[9999] overflow-y-auto" style={{ maxHeight: '116px', minWidth: '200px' }}>
                                        {currentMentionList.map((user, index) => {
                                            const [displayName, userName, profilePic] = user.split(":::");
                                            return (
                                                <div
                                                    key={index}
                                                    onMouseDown={() => handleMentionClick(user)}
                                                    className="px-3 py-2 cursor-pointer hover:bg-foreground-hover flex items-center gap-2"
                                                >
                                                    {profilePic && profilePic !== "null" && profilePic.trim() !== "" && (
                                                        <Image
                                                            src={profilePic}
                                                            alt={"??"}
                                                            width={24}
                                                            height={24}
                                                            className="w-6 h-6 rounded-full text-text-secondary font-semibold text-sm sm:text-base"
                                                        />
                                                    )}
                                                    <span className="font-medium text-text-primary">{displayName}</span>{" "}
                                                    <span className="text-text-secondary">@{userName.slice(0, 10)}{userName.length > 10 ? '...' : null}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            {isTextareaFocused && (
                                <div className="absolute bottom-2 right-2 text-xs text-text-secondary/70">
                                    {newComment.length}/1000
                                </div>
                            )}
                            {/* Image Attachment Preview Box */}
                            <div id="attachment_main" className="mt-2">
                                {/* ... (Keep image/gif preview logic) ... */}
                                {selectedImage && (
                                    <div className="group relative w-32 h-32 border border-border rounded overflow-hidden">
                                        <Image src={URL.createObjectURL(selectedImage)} alt="Preview" width={128} height={128} loading="lazy" className={`object-cover w-full h-full transition-filter duration-200 ${isSpoilerActive ? 'blur-md' : 'blur-none'}`} />
                                        <div className="absolute top-1 right-1 flex items-center gap-1 p-0.5 bg-black/60 dark:bg-black/70 rounded transition-opacity duration-150">
                                            <button onClick={toggleSpoilerImage} type="button" className="p-1 text-white hover:bg-white/30 rounded transition-colors" title={isSpoilerActive ? "Remove spoiler tag" : "Mark as spoiler"}>
                                                {isSpoilerActive ? <RiEyeOffLine size={16} /> : <RiEyeLine size={16} />}
                                            </button>
                                            <button onClick={removeImage} className="p-1 text-white hover:bg-white/30 rounded transition-colors" title="Remove attachment">
                                                <RiDeleteBinLine size={16} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                                {selectedGif && (
                                    <div className="group relative w-32 h-32 border border-border rounded overflow-hidden">
                                        <Image src={selectedGif} alt="Selected GIF" width={128} height={128} loading="lazy" unoptimized className={`object-cover w-full h-full transition-filter duration-200 ${isSpoilerActive ? 'blur-md' : 'blur-none'}`} />
                                        <div className="absolute top-1 right-1 flex items-center gap-1 p-0.5 bg-black/60 dark:bg-black/70 rounded transition-opacity duration-150">
                                            <button onClick={toggleSpoilerImage} type="button" className="p-1 text-white hover:bg-white/30 rounded transition-colors" title={isSpoilerActive ? "Remove spoiler tag" : "Mark as spoiler"}>
                                                {isSpoilerActive ? <RiEyeOffLine size={16} /> : <RiEyeLine size={16} />}
                                            </button>
                                            <button onClick={removeGif} className="p-1 text-white hover:bg-white/30 rounded transition-colors" title="Remove attachment">
                                                <RiDeleteBinLine size={16} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                                <input 
                                    type="file" 
                                    accept="image/*" 
                                    ref={fileInputRef} 
                                    style={{ 
                                        ...(typeof window !== 'undefined' && /WebKit/.test(navigator.userAgent) && !/Edge/.test(navigator.userAgent) 
                                            ? { position: 'absolute', left: '-9999px', opacity: 0 } 
                                            : { display: 'none' })
                                    }} 
                                    onChange={handleImageChange} 
                                />
                            </div>
                        </div>

                        {/* Formatting Toolbar */}
                        <FormattingToolbar
                            isVisible={isTextareaFocused}
                            insertFormat={(formatOrMarkdown: string, parentId?: number | null, fileInputRef?: React.RefObject<HTMLInputElement | null>, textAreaRef?: React.RefObject<HTMLTextAreaElement | null>, isRawMarkdown?: boolean) => {
                                // Handle mention locally
                                if (formatOrMarkdown === "mention") {
                                    if (!textareaRef?.current) return;
                                    
                                    const textarea = textareaRef.current;
                                    const start = textarea.selectionStart;
                                    const newText = newComment.substring(0, start) + "@" + newComment.substring(start);
                                    setNewComment(newText);
                                    
                                    setTimeout(() => {
                                        if (textareaRef.current) {
                                            const newPosition = start + 1;
                                            textareaRef.current.focus();
                                            textareaRef.current.setSelectionRange(newPosition, newPosition);
                                            setForceMentionList(true);
                                        }
                                    }, 0);
                                    return;
                                }
                                
                                // Handle gif locally
                                if (formatOrMarkdown === "gif") {
                                    setSelectedImage(null); // Clear any selected image
                                    setIsGifPickerOpen(true);
                                    handleFetchGifs(""); // Fetch initial GIFs
                                    return;
                                }
                                
                                // For other formats, use the parent's insertFormat
                                insertFormat(formatOrMarkdown, parentId, fileInputRef, textAreaRef, isRawMarkdown || false);
                            }}
                            parentId={null}
                            fileInputRef={fileInputRef ? fileInputRef : undefined}
                            textAreaRef={textareaRef ? textareaRef : undefined}
                        />

                        {/* Submit/Cancel Buttons Container */}
                        <motion.div
                            initial={false}
                            animate={{
                                height: isTextareaFocused ? 'auto' : 0,
                                opacity: isTextareaFocused ? 1 : 0,
                                marginTop: isTextareaFocused ? '8px' : '0px'
                            }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                        >
                            <div className="flex flex-col sm:flex-row sm:justify-between pt-2 pb-1 gap-2">
                                <div className="hidden sm:flex text-xs text-text-secondary items-center">
                                    <span>Press </span><kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-background border border-border rounded">Shift</kbd><span>+</span><kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-background border border-border rounded">Enter</kbd><span> to submit</span>
                                </div>
                                {/* Add padding to the right of this container */}
                                <div className="flex gap-2 justify-end pr-1"> {/* <--- Added pr-1 (or pr-2 if needed) */}
                                    <button
                                        type="button"
                                        onClick={() => { setIsTextareaFocused(false); setNewComment(''); }}
                                        className="px-2 sm:px-3 py-1 sm:py-2 text-text-secondary hover:text-text-primary hover:bg-foreground-hover rounded-md font-medium text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-1 focus:ring-offset-background transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        className="px-2 sm:px-3 py-1 sm:py-2 bg-primary text-white rounded-lg hover:brightness-95 hover:scale-103 transition-all font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                        disabled={(!newComment.trim() && !hasAttachmentMainComment) || !userData}
                                    >
                                        Post Comment
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            )}
            {isGifPickerOpen && <GifPicker
                setSelectedGif={setSelectedGif}
                isGifPickerOpen={isGifPickerOpen}
                setIsGifPickerOpen={setIsGifPickerOpen}
                setSelectedImage={setSelectedImage}
                setHasAttachmentMainComment={setHasAttachmentMainComment}
                setIsSpoilerActive={setIsSpoilerActive}
                fetchGifs={handleFetchGifs}
                gifResults={gifResults}
            />}
        </form>
    );
}