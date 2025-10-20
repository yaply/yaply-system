import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { FormattingToolbar } from './FormattingToolbar';
import { UserData, GifResult } from '../types';
import { RiAlertLine, RiEyeLine, RiEyeOffLine, RiDeleteBinLine } from 'react-icons/ri';
import GifPicker from './GifPicker';

interface ReplyFormProps {
    commentId: number;
    onSubmit: (text: string) => void;
    onCancel: () => void;
    // This is the function provided by Comment.tsx, which is correctly wired
    // to call page.tsx's insertFormat with the right context (commentId and refs).
    insertFormat: (
        formatOrMarkdown: string,
        parentIdFromToolbar?: number | null, // Will be commentId, passed by FormattingToolbar
        fileInputRefFromToolbar?: React.RefObject<HTMLInputElement | null>, // ReplyForm's fileInputRef
        textAreaRefFromToolbar?: React.RefObject<HTMLTextAreaElement | null>, // ReplyForm's textAreaRef
        isRawMarkdown?: boolean
    ) => void;
    userData: UserData | null;
    mentionableUsers: string[];
    setMentionableUsers: (users: string[]) => void;
    // GIF-related props
    gifResults: GifResult[];
    handleFetchGifs: (query: string) => Promise<void>;
}

export const ReplyForm = ({ commentId, onSubmit, onCancel, insertFormat: propInsertFormat, userData, mentionableUsers, setMentionableUsers, gifResults, handleFetchGifs }: ReplyFormProps) => { // eslint-disable-line @typescript-eslint/no-unused-vars
    const [isSpoilerActive, setIsSpoilerActive] = useState(false);
    const [replyText, setReplyText] = useState('');
    const [isReplyTextareaFocused, setIsReplyTextareaFocused] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const [selectedImage, setSelectedImage] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [hasAttachmentReply, setHasAttachmentReply] = useState<boolean>(false);

    const [selectedGif, setSelectedGif] = useState<string | null>(null); // Stores GIF URL
    const [isGifPickerOpen, setIsGifPickerOpen] = useState(false);
    // const [gifResults, setGifResults] = useState<GifResult[]>([]); // Unused variable

    const [forceMentionList, setForceMentionList] = useState<boolean>(false);
  
    // const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL; // Unused variable

    const [currentMentionList, setCurrentMentionList] = useState<string[]>([]);

    // handleToolbarAction function was unused - removed

    useEffect(() => {
        const handleMentionList = () => {
            if (!textareaRef.current) return;

            let cursorPosition = textareaRef.current.selectionStart;

            if (forceMentionList) {
                cursorPosition += 1;
            }

            if (replyText.length === 0 && forceMentionList) {
                const updatedText = replyText.slice(0, cursorPosition) + '@' + replyText.slice(cursorPosition);
                setReplyText(updatedText);
            }

            const textBeforeCursor = replyText.slice(0, cursorPosition);
            const mentionMatch = textBeforeCursor.match(/@([a-zA-Z0-9]*)$/);
            console.log("Mention match:", mentionMatch);
            console.log("Text before cursor:", textBeforeCursor);
            console.log("Cursor position:", cursorPosition);

            if (mentionMatch || forceMentionList) {
                const searchTerm = mentionMatch?.[1].toLowerCase();
                const filteredUsers = mentionableUsers
                    .filter(user => {
                        const [displayName, userName] = user.split(":::");
                        return (
                            displayName.toLowerCase().includes(searchTerm || "") ||
                            userName.toLowerCase().includes(searchTerm || "")
                        );
                    })
                    .slice(0, 3); // Limit to 3 users
                setCurrentMentionList(filteredUsers);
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
                console.log("Backspace pressed in textarea");
                const cursorPosition = textareaRef.current.selectionStart;
                const textBeforeCursor = replyText.slice(0, cursorPosition);
                const mentionMatch = textBeforeCursor.match(/@[^ ]*$/);

                if (mentionMatch) {
                    const mentionStart = textBeforeCursor.lastIndexOf("@");
                    const updatedText =
                        replyText.slice(0, mentionStart) +
                        replyText.slice(cursorPosition);
                    setReplyText(updatedText);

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
    }, [replyText, forceMentionList, mentionableUsers]);

    const handleMentionClick = (user: string) => {
        console.log("handleMentionClick triggered with user:", user);
        if (!textareaRef.current) {
            console.error("textareaRef.current is null");
            return;
        }

        const [_userDisplayName, userName, userPfp] = user.split(":::"); // eslint-disable-line @typescript-eslint/no-unused-vars
        console.log("Extracted userName:", userName);
        console.log("Extracted userPfp:", userPfp);

        const cursorPosition = textareaRef.current.selectionStart;
        console.log("Cursor position:", cursorPosition);

        const textBeforeCursor = replyText.slice(0, cursorPosition);
        const textAfterCursor = replyText.slice(cursorPosition);
        console.log("Text before cursor:", textBeforeCursor);
        console.log("Text after cursor:", textAfterCursor);

        const updatedText =
            textBeforeCursor.replace(/@([a-zA-Z0-9]*)$/, `@${userName} `) +
            textAfterCursor;
        console.log("Updated text:", updatedText);

        setReplyText(updatedText);
        setCurrentMentionList([]);

        // Move the cursor to the end of the inserted username
        setTimeout(() => {
            if (textareaRef.current) {
                textareaRef.current.selectionStart = textareaRef.current.selectionEnd = cursorPosition + userName.length + 2;
                textareaRef.current.focus();
                console.log("Cursor moved to:", textareaRef.current.selectionStart);
            } else {
                console.error("textareaRef.current is null during cursor repositioning");
            }
        }, 0);
    };

    const removeImage = () => {
        setSelectedImage(null);
        setHasAttachmentReply(false);
        setIsSpoilerActive(false); // Reset spoiler state when removing image
        if (fileInputRef.current) {
          fileInputRef.current.value = ''; // Clear input
        }
      };


      const toggleSpoilerImage = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation(); // Prevent potential parent clicks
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
        setHasAttachmentReply(true);
        setSelectedImage(processedFile);
    };

      const removeGif = () => {
        setSelectedGif(null);
        setHasAttachmentReply(false);
      };

      const fetchGifs = async (_query: string) => { // eslint-disable-line @typescript-eslint/no-unused-vars
        // Function kept for potential future use - GifPicker handles its own data fetching
      };
    
    const popupRef = useRef<Window | null>(null);
    const [popupClosed, setPopupClosed] = useState(false);
  const [, setShouldOpenBroadcastChannel] = useState(false);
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
      if (popupClosed) {
        window.location.reload(); // Refresh page when popup is closed
      }
    }, [popupClosed]);

    // Add a custom format handler that updates the React state
    const handleFormat = (
        formatOrMarkdown: string, // First argument from FormattingToolbar
        // The following arguments are also passed by FormattingToolbar positionally.
        // We might not use all of them if relying on scoped refs/state,
        // but the signature needs to accept them so `isRawMarkdownParam` is correctly received.
        _parentIdFromToolbar?: number | null,
        _fileInputRefFromToolbar?: React.RefObject<HTMLInputElement | null>,
        _textAreaRefFromToolbar?: React.RefObject<HTMLTextAreaElement | null>,
        isRawMarkdownParam: boolean = false // Fifth argument from FormattingToolbar
    ) => {
        if (formatOrMarkdown === "image" && fileInputRef.current) {
            fileInputRef.current.click();
            return; 
        }

        if (formatOrMarkdown === "gif") {
            setSelectedImage(null);
            setIsGifPickerOpen(true);
            fetchGifs(""); 
            return; 
        }

        if (!textareaRef.current) return;
        
        const textarea = textareaRef.current; // Using scoped ref
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const currentTextValue = replyText; // Using state value
        const selectedText = currentTextValue.substring(start, end);

        if (formatOrMarkdown === "mention") { 
            const newText = currentTextValue.substring(0, start) + "@" + currentTextValue.substring(start);
            setReplyText(newText);
            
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
        
        let prefix = '';
        let suffix = '';
        let replacement = ""; // Used for multi-line replacements or special formats

        if (isRawMarkdownParam) { // If raw markdown is provided (e.g., for links)
            replacement = formatOrMarkdown;
        } else {
            switch(formatOrMarkdown) {
                case 'bold':
                    prefix = '**';
                    suffix = '**';
                    break;
                case 'italic':
                    prefix = '_';
                    suffix = '_';
                    break;
                case 'underline': // Matches page.tsx
                    prefix = '++';
                    suffix = '++';
                    break;
                case 'strikethrough':
                    prefix = '~~';
                    suffix = '~~';
                    break;
                case 'code':
                    if (selectedText.includes("\n")) { // Block code
                        prefix = "```\n";
                        suffix = "\n```";
                    } else { // Inline code
                        prefix = "`";
                        suffix = "`";
                    }
                    break;
                case 'quote': 
                    prefix = "> ";
                    suffix = ""; // Suffix is empty for quote
                    if (selectedText.includes("\n")) {
                        replacement = selectedText.split("\n").map(line => prefix + line).join("\n");
                    }
                    // For single line, prefix + selectedText + suffix will be used by finalTextToInsert logic
                    break;
                case 'ul': // Unordered list
                    prefix = "- ";
                    suffix = "";
                    if (selectedText.includes("\n")) {
                        replacement = selectedText.split("\n").map(line => prefix + line).join("\n");
                    }
                    // For single line or no selection, prefix + selectedText + suffix handles it
                    break;
                case 'ol': // Ordered list
                    prefix = "1. "; 
                    suffix = "";
                    if (selectedText.includes("\n")) {
                        replacement = selectedText.split("\n").map((line, index) => `${index + 1}. ${line}`).join("\n");
                    }
                    // For single line or no selection, prefix + selectedText + suffix handles it
                    break;
                case 'spoiler':
                    prefix = '||';
                    suffix = '||';
                    break;
                default:
                    console.warn("Unknown format type in ReplyForm handleFormat:", formatOrMarkdown);
                    return; 
            }
        }
        
        let finalTextToInsert;
        if (replacement) { // If replacement was determined by a special case (raw markdown, multi-line quote/list)
          finalTextToInsert = replacement;
        } else { // Standard prefix/suffix application
          finalTextToInsert = prefix + selectedText + suffix;
        }
        
        const newText = 
            currentTextValue.substring(0, start) + 
            finalTextToInsert + 
            currentTextValue.substring(end);
        
        setReplyText(newText);
        
        setTimeout(() => {
            if (textareaRef.current) {
                textareaRef.current.focus();
                let newCursorPositionStart;
                let newCursorPositionEnd;

                // This cursor logic already handles the 'replacement' case,
                // which now includes raw markdown.
                if (replacement) { 
                    newCursorPositionStart = start + finalTextToInsert.length;
                    newCursorPositionEnd = newCursorPositionStart;
                } else if (selectedText) { 
                    newCursorPositionStart = start + prefix.length;
                    newCursorPositionEnd = start + prefix.length + selectedText.length;
                } else { 
                    newCursorPositionStart = start + prefix.length;
                    newCursorPositionEnd = newCursorPositionStart;
                }
                textareaRef.current.setSelectionRange(newCursorPositionStart, newCursorPositionEnd);
            }
        }, 0);
    };

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.focus();
        }
    }, []);
    
    const handleSubmit = () => {
        if (!replyText.trim() && !hasAttachmentReply) return;
        onSubmit(replyText);
        setReplyText('');

        setSelectedImage(null);
        setSelectedGif(null); // Clear selected GIF
        setHasAttachmentReply(false);
        setIsSpoilerActive(false); // Reset spoiler state
        if (fileInputRef.current) {
          fileInputRef.current.value = ''; // Clear input
          delete fileInputRef.current.dataset.spoiler; // Clear spoiler dataset just in case
        }
    };
    
    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        // Submit on Shift+Enter
        if (e.key === 'Enter' && e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
        // Cancel on Escape
        else if (e.key === 'Escape') {
            e.preventDefault();
            onCancel();
        }
    };
    
    return (
        <div className="mt-4 w-full" style={{ maxWidth: '100%', boxSizing: 'border-box' }}>
            <div className="flex items-start gap-2 sm:gap-3" style={{ maxWidth: '100%', flexWrap: 'nowrap' }}>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-foreground-hover flex items-center justify-center flex-shrink-0">
                    {userData && userData.userPfp ? (
                            <Image 
                                src={userData.userPfp} 
                                alt="User Profile" 
                                width={40}
                                height={40}
                                className="w-full h-full rounded-full object-cover" 
                            />
                        ) : (
                            <span className="text-primary font-semibold text-sm sm:text-base">??</span>
                        )}
                </div>
                <div className="flex-1" style={{ minWidth: 0, maxWidth: '100%' }}>
                    <div className="relative w-full pr-0.5" style={{ maxWidth: '100%', zIndex: 9999, paddingTop: currentMentionList.length > 0 ? '130px' : '0px' }}>
                        <textarea
                            id={`replyTextarea-${commentId}`}
                            ref={textareaRef}
                            autoFocus
                            placeholder="Write a reply..."
                            className="w-full p-2 sm:p-3 border border-border bg-background rounded-lg focus:ring-2 focus:ring-primary 
                            focus:border-primary resize-none text-sm sm:text-base
                            text-text-primary placeholder-placeholder
                            min-h-[80px]"
                            style={{ 
                                width: '100%', 
                                maxWidth: '100%', 
                                boxSizing: 'border-box',
                                overflowWrap: 'break-word',
                                wordWrap: 'break-word'
                            }}
                            data-reply-id={commentId}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            onFocus={() => setIsReplyTextareaFocused(true)}
                            onKeyDown={handleKeyDown}
                            maxLength={1000}
                        />
                        {currentMentionList.length > 0 && (
                            <div className="absolute bg-popover border border-popover-border rounded shadow-md z-[9999] overflow-y-auto" style={{ maxHeight: '116px', minWidth: '200px', top: '8px', left: '0' }}>
                                {currentMentionList.map((user, index) => {
                                    const [displayName, userName, profilePic] = user.split(":::");
                                    return (
                                        <div
                                            key={index}
                                            onMouseDown={() => handleMentionClick(user)}
                                            className="px-3 py-2 cursor-pointer hover:bg-popover-hover flex items-center gap-2"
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
                                            <span className="font-medium">{displayName}</span>{" "}
                                            <span className="text-text-secondary">@{userName.slice(0, 10)}{userName.length > 10 ? '...' : null}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                        {isReplyTextareaFocused && (
                            <div className="absolute bottom-2 right-2 text-xs text-text-secondary">
                                {replyText.length}/1000
                            </div>
                        )}
                        {/* Image Attachment Preview Box */}
                        <div id="attachment_reply" className="mt-2">
                            {selectedImage && (
                            <div className="group relative w-32 h-32 border rounded overflow-hidden">
                                <Image
                                    src={URL.createObjectURL(selectedImage)}
                                    alt="Preview"
                                    width={128}
                                    height={128}
                                    className={`object-cover w-full h-full transition-filter duration-200 ${isSpoilerActive ? 'blur-md' : 'blur-none'}`}
                                />
                                <div className="absolute top-1 right-1 flex items-center gap-1 p-0.5 bg-black/60 dark:bg-black/70 rounded transition-opacity duration-150">
                                    {/* Spoiler Toggle Button */}
                                    <button
                                        onClick={toggleSpoilerImage}
                                        type="button"
                                        className="p-1 text-white hover:bg-popover/20 rounded transition-colors"
                                        title={isSpoilerActive ? "Remove spoiler tag" : "Mark as spoiler"}
                                    >
                                        {isSpoilerActive ? <RiEyeOffLine size={16} /> : <RiEyeLine size={16} />}
                                    </button>
                                    {/* Remove Button */}
                                    <button
                                        onClick={removeImage}
                                        className="p-1 text-white hover:bg-popover/20 rounded transition-colors" // Keep red color
                                        title="Remove attachment"
                                    >
                                        <RiDeleteBinLine size={16} />
                                    </button>
                                </div>
                            </div>
                        )}
                        {selectedGif && (
                        <div className="group relative w-32 h-32 border rounded overflow-hidden">
                            <Image
                            src={selectedGif}
                            alt="Selected GIF"
                            width={128}
                            height={128}
                            unoptimized
                            className={`object-cover w-full h-full transition-filter duration-200 ${isSpoilerActive ? 'blur-md' : 'blur-none'}`}
                            />
                            <div className="absolute top-1 right-1 flex items-center gap-1 p-0.5 bg-black/60 dark:bg-black/70 rounded transition-opacity duration-150">
                                {/* Spoiler Toggle Button */}
                                <button
                                    onClick={toggleSpoilerImage}
                                    type="button"
                                    className="p-1 text-white hover:bg-popover/20 rounded transition-colors"
                                    title={isSpoilerActive ? "Remove spoiler tag" : "Mark as spoiler"}
                                >
                                    {/* Show different icon based on state */}
                                    {isSpoilerActive ? <RiEyeOffLine size={16} /> : <RiEyeLine size={16} />}
                                </button>
                                {/* Remove Button */}
                                <button
                                    onClick={removeGif}
                                    className="p-1 text-white hover:bg-popover/20 rounded transition-colors"
                                    title="Remove attachment"
                                >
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

                    <FormattingToolbar 
                        isVisible={isReplyTextareaFocused} 
                        insertFormat={handleFormat}
                        parentId={commentId}
                        fileInputRef={fileInputRef}
                        textAreaRef={textareaRef}
                    />

{!userData ? (
    <div className="mt-3 border-l-4 border-[var(--color-info-border)] bg-[var(--color-info-bg-soft)] p-3.5 rounded-md flex items-start gap-3 shadow-sm">
        <RiAlertLine className="h-5 w-5 text-[var(--color-info-icon)] mt-px shrink-0" aria-hidden="true" />
        <div className="flex-1">
            <p className="text-sm text-[var(--color-info-text-primary)]">
                <strong>You must be logged in</strong> to post comments.
            </p>
        </div>
        <button
            type="button"
            className="ml-auto px-3 py-1.5 bg-primary text-primary-foreground rounded-md hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-[var(--color-info-bg-soft)] transition-opacity text-sm font-medium whitespace-nowrap"
            onClick={openLoginPopup}
        >
            Login
        </button>
    </div>
) : null}                 

                    <div className="flex flex-col sm:flex-row sm:justify-between pt-2 gap-2" style={{ flexWrap: 'wrap' }}>
                        {/* Add keyboard shortcut hint - only visible on sm screens and up */}
                        <div className="hidden sm:flex text-xs text-text-secondary items-center">
                            <span>Press </span>
                            <kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-background border border-border rounded">Shift</kbd> {/* Simplified kbd border */}
                            <span>+</span>
                            <kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-background border border-border rounded">Enter</kbd> {/* Simplified kbd border */}
                            <span> to submit</span>
                        </div>
                        
                        {/* Added pr-1 (or pr-2 if needed) to this div for Reply button scale */}
                        <div className="flex flex-wrap gap-2 justify-end pr-1"> 
                            <button 
                                type="button"
                                onClick={onCancel}
                                className="px-2 sm:px-3 py-1 sm:py-2 text-text-secondary hover:text-text-primary hover:bg-foreground-hover rounded-md font-medium text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-1 focus:ring-offset-background transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={handleSubmit}
                                className="px-2 sm:px-3 py-1 sm:py-2 bg-primary text-white rounded-lg hover:brightness-95 hover:scale-105 transition-all font-medium text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                disabled={(!replyText.trim() && !hasAttachmentReply) || !userData}
                            >
                                Reply
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            {isGifPickerOpen && <GifPicker
  setSelectedGif={setSelectedGif}
  isGifPickerOpen={isGifPickerOpen}
  setIsGifPickerOpen={setIsGifPickerOpen}
  setSelectedImage={setSelectedImage}
  setHasAttachmentReply={setHasAttachmentReply}
  setIsSpoilerActive={setIsSpoilerActive}
  fetchGifs={handleFetchGifs}
  gifResults={gifResults}
/>}
        </div>
    );
};