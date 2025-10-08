import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { RiDeleteBinLine, RiEyeLine, RiEyeOffLine } from "react-icons/ri";
import { UserData, Comment as CommentType, GifResult } from "../types";
import GifPicker from "./GifPicker"; // Assuming same picker
import { FormattingToolbar } from "./FormattingToolbar";

interface EditProps {
    sectionId: string;
    commentObj: CommentType | null;
    userData: UserData | null;
    onCancelEdit: () => void;
    onSubmitEdit: () => void;
    comments: CommentType[];
    setComments: (value: CommentType[]) => void;
    setErrorWhenSubmitting: (value: string | null) => void;
    whichCommentError: number | null;
    setWhichCommentError: (value: number | null) => void;
    mentionableUsers: string[];
    setMentionableUsers: (value: string[]) => void;
    // GIF-related props
    gifResults: GifResult[];
    handleFetchGifs: (query: string) => Promise<void>;
}

const Edit: React.FC<EditProps> = ({
    sectionId,
    commentObj,
    userData,
    onCancelEdit,
    onSubmitEdit,
    comments,
    setComments,
    setErrorWhenSubmitting,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    whichCommentError,
    setWhichCommentError,
    mentionableUsers,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    setMentionableUsers,
    gifResults,
    handleFetchGifs,
}) => {
    const [isSpoilerActive, setIsSpoilerActive] = useState(false);
    const [editText, setEditText] = useState('');
    const [iseditTextareaFocused, setIseditTextareaFocused] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);

    const [selectedImage, setSelectedImage] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [hasAttachmentEdit, setHasAttachmentEdit] = useState<boolean>(false);

    const [selectedGif, setSelectedGif] = useState<string | null>(null); // Stores GIF URL
    const [isGifPickerOpen, setIsGifPickerOpen] = useState(false);
    const [, setGifResults] = useState<unknown[]>([]);
  
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

    const [currentMentionList, setCurrentMentionList] = useState<string[]>([]);
    const [forceMentionList, setForceMentionList] = useState<boolean>(false);

    useEffect(() => {
        const handleMentionList = () => {
            if (!textareaRef.current) return;

            let cursorPosition = textareaRef.current.selectionStart;

            if (forceMentionList) {
                cursorPosition += 1;
            }

            if (editText.length === 0 && forceMentionList) {
                const updatedText = editText.slice(0, cursorPosition) + '@' + editText.slice(cursorPosition);
                setEditText(updatedText);
            }

            console.log("Edit text:", editText);
            const textBeforeCursor = editText.slice(0, cursorPosition+1);
            console.log("Text Before Cursor: ", textBeforeCursor);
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
                const textBeforeCursor = editText.slice(0, cursorPosition);
                const mentionMatch = textBeforeCursor.match(/@[^ ]*$/);

                if (mentionMatch) {
                    const mentionStart = textBeforeCursor.lastIndexOf("@");
                    const updatedText =
                        editText.slice(0, mentionStart) +
                        editText.slice(cursorPosition);
                    setEditText(updatedText);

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
    }, [editText, textareaRef, forceMentionList, mentionableUsers]);

    const handleMentionClick = (user: string) => {
        console.log("handleMentionClick triggered with user:", user);
        if (!textareaRef.current) {
            console.error("textareaRef.current is null");
            return;
        }

        const [, userName, userPfp] = user.split(":::"); // Ignore displayName
        console.log("Extracted userName:", userName);
        console.log("Extracted userPfp:", userPfp);

        const cursorPosition = textareaRef.current.selectionStart;
        console.log("Cursor position:", cursorPosition);

        const textBeforeCursor = editText.slice(0, cursorPosition);
        const textAfterCursor = editText.slice(cursorPosition);
        console.log("Text before cursor:", textBeforeCursor);
        console.log("Text after cursor:", textAfterCursor);

        const updatedText =
            textBeforeCursor.replace(/@([a-zA-Z0-9]*)$/, `@${userName} `) +
            textAfterCursor;
        console.log("Updated text:", updatedText);

        setEditText(updatedText);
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

    console.log("Section ID: " + sectionId)

    useEffect(() => {
        // append comment content to editText
        if (commentObj?.content) {
            console.log("Reversing mentions in comment content");
            const mentionAnchorRegex = /<a[^>]*href="\/(?:u\/([^"]+)|404)"[^>]*>@([^<]+)<\/a>/g;
            commentObj.content = commentObj.content.replace(mentionAnchorRegex, (match, userName, displayName) => {
                console.log("Found mention anchor:", match); // Debugging line
                console.log("Extracted userName:", userName, "displayName:", displayName); // Debugging line
                return userName ? `@${userName}` : "@unknown-user";
            });
        }

        setEditText(commentObj?.content || "");


        // make sure the pointer starts at the end of the comment
        const textarea = textareaRef.current;
        if (textarea) {
          // Move cursor to the end
          if (commentObj && commentObj.content) {
            textarea.selectionStart = textarea.selectionEnd = commentObj.content.length;
          }
        }

        // check if comment has any attachments
        if (commentObj?.attachment) {
            setSelectedGif(commentObj?.attachment);
            setHasAttachmentEdit(true);

            if (commentObj.attachment_is_spoiler) {
                setIsSpoilerActive(commentObj.attachment_is_spoiler);
            }
        }
      }, [commentObj]); // Add commentObj dependency

    const removeImage = () => {
        setSelectedImage(null);
        setHasAttachmentEdit(false);
        setIsSpoilerActive(false); // Reset spoiler state when removing image
        if (fileInputRef.current) {
          fileInputRef.current.value = ''; // Clear input
        }
      };


      const toggleSpoilerImage = (e: React.MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation(); // Prevent potential parent clicks
        setIsSpoilerActive(prev => !prev);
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
        setHasAttachmentEdit(true);
        setSelectedImage(file);
      };

      const removeGif = () => {
        setSelectedGif(null);
        setHasAttachmentEdit(false);
      };

      const fetchGifs = async (query: string) => {
        const apiKey = process.env.NEXT_PUBLIC_TENOR_API_KEY;
        const endpoint = query
          ? `https://tenor.googleapis.com/v2/search?q=${query}&key=${apiKey}&limit=30`
          : `https://tenor.googleapis.com/v2/featured?key=${apiKey}&limit=30`;
    
        const res = await fetch(endpoint);
        const data = await res.json();
        setGifResults(data.results);
      };

    // Add a custom format handler that updates the React state
    const handleFormat = (format: string) => {
        if (format === "image" && fileInputRef) {
            fileInputRef.current?.click()
          }

          if (format === "gif") {
            setSelectedImage(null);
            setIsGifPickerOpen(true);
            fetchGifs(""); // Load trending GIFs initially  
          }
      

        if (!textareaRef.current) return;
        
        const textarea = textareaRef.current;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const text = editText;

        if (format === "mention" && textareaRef) {
            console.log("Mention format triggered");
            // Add @ to the end of the text area (or wherever the current cursor is)
            const start = textareaRef.current.selectionStart || 0;
            const end = textarea.selectionEnd || 0;
            const text = editText;
      
            const newText = text.substring(0, start) + "@" + text.substring(end);
      
            // Update the textarea value
            if (textarea) {
      
              // Trigger input event to ensure React components update
              const event = new Event("input", { bubbles: true });
              textarea.dispatchEvent(event);
      
              // Update the replyText state and set cursor position after React updates the DOM
              const newPosition = start + 1;
              console.log("New position:", newPosition);
              console.log(newText);
              setEditText(newText);
              textareaRef.current.focus();
              setTimeout(() => {
                  if (textareaRef.current) {
                      textareaRef.current.focus();
                      textareaRef.current.setSelectionRange(newPosition, newPosition);
                      setForceMentionList(true);
                  }
              }, 0);
            }
          }
        
        let prefix = '';
        let suffix = '';
        
        switch(format) {
            case 'bold':
                prefix = '**';
                suffix = '**';
                break;
            case 'italic':
                prefix = '_';
                suffix = '_';
                break;
            case 'underline':
                prefix = '__';
                suffix = '__';
                break;
            case 'strikethrough':
                prefix = '~~';
                suffix = '~~';
                break;
            case 'code':
                prefix = '`';
                suffix = '`';
                break;
            case 'quote':
                prefix = '> ';
                break;
            case 'spoiler':
                prefix = '||';
                suffix = '||';
                break;
        }
        
        const newText = 
            text.substring(0, start) + 
            prefix + 
            text.substring(start, end) + 
            suffix + 
            text.substring(end);
        
        // Update React state
        setEditText(newText);
        
        // Set cursor position after React has updated the DOM
        setTimeout(() => {
            if (textarea) {
                const newPosition = start + prefix.length + (end - start) + suffix.length;
                textarea.focus();
                textarea.setSelectionRange(newPosition, newPosition);
            }
        }, 0);
    };

    useEffect(() => {
        if (textareaRef.current) {
            textareaRef.current.focus();
        }
    }, []);
    
    const handleSubmitEdit = (text: string) => {
        console.log("We're handling submit edit...")
        let selectedImage: File | string | null = null;
        let imageIsSpoiler: boolean = false;
        let hasGifAttached: boolean = false;

        // Attempt to extract an optional image from the reply comment input
        const attachmentReplyDiv = document.getElementById("attachment_edit");
        const fileInput = attachmentReplyDiv?.querySelector("input[type='file']") as HTMLInputElement | null;
        const gifElement = attachmentReplyDiv?.querySelector("img");
        let gif = gifElement ? gifElement.src : null;

        // check if gif contains /image?url=
        // if it does only take part after ?url= as the link
        if (gif && gif.includes('/image?url=')) {
            const urlPart = gif.split('?url=')[1];
            gif = decodeURIComponent(urlPart);
        }


        if (fileInput && fileInput.files && fileInput.files.length > 0) {
        selectedImage = fileInput.files[0];

        // Check if the image is marked as a spoiler
        imageIsSpoiler = isSpoilerActive

        // Clear the attachment from the input field after selecting the image
        fileInput.value = "";

        // Optionally, you can handle the image preview or reset the input field here
        console.log("Image attached to the comment:", selectedImage);
        } else if (gif) {
        selectedImage = gif;

        imageIsSpoiler = isSpoilerActive;

        if (fileInput) fileInput.value = "";
        setSelectedGif(null);

        hasGifAttached = true;

        console.log("Image attached to the comment:", selectedImage);
        } else {
        console.log("No image found in the main comment input.");
        }
    
        if (!text.trim() && !selectedImage) return;
    
        // Submit the comment to the backend
        const submitComment = async () => {
          try {
            const formData = new FormData();
            formData.append("comment_section_id", sectionId);
            formData.append("comment_content", text);
            formData.append("commenter_id", userData?.userId || "");
            formData.append("attachment_is_spoiler", String(imageIsSpoiler));
            if (commentObj && commentObj.id !== undefined) {
                formData.append("comment_id", String(commentObj.id));
            }
            if (hasGifAttached && hasAttachmentEdit) {
              if (selectedImage) {
                formData.append("attachment_tenor", selectedImage);
              }
            } else if (selectedImage && hasAttachmentEdit) {
              formData.append("attachment", selectedImage);
            }
    
            const accessToken = localStorage.getItem('access_token');
            const headers: Record<string, string> = {};
            
            if (accessToken) {
              headers["Authorization"] = `Bearer ${accessToken}`;
            }

            const response = await fetch(`${backendUrl}/api/comments/edit_comment`, {
              method: "POST",
              headers,
              body: formData,
            });
    
    
            if (!response.ok) {
              let error_message: string = "Your comment was not submitted.";
              try {
                const data = await response.json();
                error_message += " " + data.message;
                if (commentObj) {
                    commentObj.error = error_message;
                }
                const unixTimestamp = Math.floor(Date.now() / 1000).toString();
                setErrorWhenSubmitting(`${error_message} (Timestamp: ${unixTimestamp})`);
                setWhichCommentError(commentObj?.id || null);
              } catch {
                error_message += " Unknown error. Contact support."
                if (commentObj) {
                    commentObj.error = error_message;
                }
                const unixTimestamp = Math.floor(Date.now() / 1000).toString();
                setErrorWhenSubmitting(`${error_message} (Timestamp: ${unixTimestamp})`);
                setWhichCommentError(commentObj?.id || null);
              }
    
              throw new Error();
            }
    
            const data = await response.json();
            console.log("Comment submitted:", data);

            // Once the comment is successfully added, update the comment with the real ID
            const updateCommentId = (comments: CommentType[]): CommentType[] => {
                return comments.map((c) => {
                    // If this is the newly added comment, set the actual ID from the backend
                    if (c.id === commentObj?.id) {
                        if (c.content) {
                            console.log("Comment has content");
                            const mentionRegex = /@([\w-]+)/g;
                            c.content = c.content.replace(mentionRegex, (match, username) => {
                              console.log("Looping through each mention match:", match); // Debugging line
                              const user = mentionableUsers.find((user) => {
                                const [, userName] = user.split(":::");
                                return userName === username;
                              });
                    
                              if (user) {
                                console.log("Found user:", user); // Debugging line
                                const [displayName, userName, , UUID] = user.split(":::");
                                if (c.mentions) c.mentions.push(UUID); // Add the UUID to the mentions array
                                else c.mentions = [UUID]; // Initialize the mentions array if it doesn't exist
                                return `<a href="${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/${userName}" target="_blank" rel="noopener noreferrer" class="text-blue-500 hover:underline">@${displayName}</a>`;
                              }
                    
                              return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-blue-500 hover:underline">@unknown-user</a>`; // If no match, keep the original mention
                            });
                        }

                        return {
                            ...c,
                            attachment: data.data.attachment,
                            commenter_id: data.data.commenter_id,
                        };
                    }

                    if (c.replies.length > 0) {
                        return {
                            ...c,
                            replies: updateCommentId(c.replies),
                        };
                    }

                    return c;
                });
            };

            setComments(updateCommentId(comments));

          } catch (error) {
            console.error("Error submitting comment:", error);
          }
        };
    
        submitComment();
      };

    const handleSubmit = () => {
        if (!editText.trim() && !hasAttachmentEdit) return;
        // handle changing stuff
        if (commentObj) {
            commentObj.content = editText.trim();
            commentObj.attachment_is_spoiler = isSpoilerActive;
            commentObj.is_edited = true;
        }

        handleSubmitEdit(editText);

        onSubmitEdit();
        setEditText('');

        setSelectedImage(null);
        setHasAttachmentEdit(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = ''; // Clear input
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
            onCancelEdit();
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
                <div className="flex-1 pr-1" style={{ minWidth: 0, maxWidth: '100%' }}>
                    <div className="relative w-full" style={{ maxWidth: '100%' }}>
                        <textarea
                            id={`editTextarea-${commentObj?.id}`}
                            ref={textareaRef}
                            autoFocus
                            placeholder="Write your edit..."
                            className="w-full p-2 sm:p-3 border border-border rounded-lg focus:ring-2 focus:ring-primary 
                            focus:border-transparent resize-none text-sm sm:text-base
                            text-text-primary placeholder-placeholder
                            min-h-[80px]"
                            style={{ 
                                width: '100%', 
                                maxWidth: '100%', 
                                boxSizing: 'border-box',
                                overflowWrap: 'break-word',
                                wordWrap: 'break-word'
                            }}
                            data-reply-id={commentObj?.id}
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                            onFocus={() => setIseditTextareaFocused(true)}
                            onKeyDown={handleKeyDown}
                            maxLength={1000}
                        />
                        {currentMentionList.length > 0 && (
                            <div className="absolute bg-popover border border-popover-border rounded shadow-md mt-1 z-10 max-h-40 overflow-y-auto">
                                {currentMentionList.map((user, index) => {
                                    const [displayName, userName, profilePic] = user.split(":::");
                                    return (
                                        <div
                                            key={index}
                                            onMouseDown={() => handleMentionClick(user)}
                                            className="px-3 py-2 cursor-pointer hover:bg-background flex items-center gap-2"
                                        >
                                            {profilePic && (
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
                        {iseditTextareaFocused && (
                            <div className="absolute bottom-2 right-2 text-xs text-text-secondary">
                                {editText.length}/1000
                            </div>
                        )}
                        {/* Image Attachment Preview Box */}
                        <div id="attachment_edit" className="mt-2">
                            {selectedImage && (
                            <div className="group relative w-32 h-32 border rounded overflow-hidden">
                                <Image
                                    src={URL.createObjectURL(selectedImage)}
                                    alt="Preview"
                                    width={128}
                                    height={128}
                                    className={`object-cover w-full h-full transition-filter duration-200 ${isSpoilerActive ? 'blur-md' : 'blur-none'}`}
                                />
                                <div className="absolute top-1 right-1 flex items-center gap-1 p-0.5 bg-black/40 rounded transition-opacity duration-150">
                                    {/* Spoiler Toggle Button */}
                                    <button
                                        onClick={toggleSpoilerImage}
                                        type="button"
                                        className="p-1 text-primary-foreground hover:bg-popover/20 rounded transition-colors"
                                        title={isSpoilerActive ? "Remove spoiler tag" : "Mark as spoiler"}
                                    >
                                        {isSpoilerActive ? <RiEyeOffLine size={16} /> : <RiEyeLine size={16} />}
                                    </button>
                                    {/* Remove Button */}
                                    <button
                                        onClick={removeImage}
                                        className="p-1 text-primary-foreground hover:bg-popover/20 rounded transition-colors" // Keep red color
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
                            className={`object-cover w-full h-full transition-filter duration-200 ${isSpoilerActive ? 'blur-md' : 'blur-none'}`}
                            />
                            <div className="absolute top-1 right-1 flex items-center gap-1 p-0.5 bg-black/40 rounded transition-opacity duration-150">
                                {/* Spoiler Toggle Button */}
                                <button
                                    onClick={toggleSpoilerImage}
                                    type="button"
                                    className="p-1 text-primary-foreground hover:bg-popover/20 rounded transition-colors"
                                    title={isSpoilerActive ? "Remove spoiler tag" : "Mark as spoiler"}
                                >
                                    {/* Show different icon based on state */}
                                    {isSpoilerActive ? <RiEyeOffLine size={16} /> : <RiEyeLine size={16} />}
                                </button>
                                {/* Remove Button */}
                                <button
                                    onClick={removeGif}
                                    className="p-1 text-primary-foreground hover:bg-popover/20 rounded transition-colors"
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
                                    ? { position: 'absolute', left: '-9999px', opacity: 0, pointerEvents: 'none' }
                                    : { display: 'none' })
                            }}
                            onChange={handleImageChange}
                        />
                    </div>
                    </div>

                    <FormattingToolbar 
                        isVisible={iseditTextareaFocused} 
                        insertFormat={handleFormat} // Use our local handler instead
                        parentId={commentObj?.id}
                    />               

                    <div className="flex flex-col sm:flex-row sm:justify-between pt-2 gap-2" style={{ flexWrap: 'wrap' }}>
                        {/* Add keyboard shortcut hint - only visible on sm screens and up */}
                        <div className="hidden sm:flex text-xs text-text-secondary items-center">
                            <span>Press </span>
                            <kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-background border border-popover-border rounded">Shift</kbd>
                            <span>+</span>
                            <kbd className="px-1.5 py-0.5 mx-1 text-xs font-mono bg-background border border-popover-border rounded">Enter</kbd>
                            <span> to edit</span>
                        </div>
                        
                                                <div className="flex flex-wrap gap-2 justify-end pr-1"> 
                            <button 
                                type="button"
                                onClick={onCancelEdit}
                                className="px-2 sm:px-3 py-1 sm:py-2 text-text-secondary hover:text-text-primary hover:bg-foreground-hover rounded-md font-medium text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-1 focus:ring-offset-background transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                onClick={handleSubmit}
                                className="px-2 sm:px-3 py-1 sm:py-2 bg-primary text-white rounded-lg hover:brightness-95 hover:scale-105 transition-all font-medium text-xs sm:text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                disabled={(!editText.trim() && !hasAttachmentEdit) || !userData}
                            >
                                Edit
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
  setHasAttachmentReply={setHasAttachmentEdit}
  setIsSpoilerActive={setIsSpoilerActive}
  fetchGifs={handleFetchGifs}
  gifResults={gifResults}
/>}
        </div>
    )
}

export default Edit;
