import { motion } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Comment, UserData } from '../types';

import { ToastContainer, toast, Bounce } from 'react-toastify';

interface CommentActionsProps {
    commentId: number;
    commentObj: Comment;
    editingId: number | null;
    setEditingId: (value: number | null) => void;
    userData: UserData | null;
    setComments: (value: Comment[]) => void;
    comments: Comment[];
    setPinnedComment: (value: Comment | null) => void;
}

export const CommentActions = ({ commentId, commentObj, editingId, setEditingId, userData, setComments, comments, setPinnedComment }: CommentActionsProps) => {
    const [activeDropdown, setActiveDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

    const handleEdit = () => {
        setEditingId(commentId); // Set the commentId as the editingId
    };

    const handlePin = () => {
        if (commentObj.is_deleted) {
            return; // Do not allow pinning if the comment is deleted
        }

        setPinnedComment(commentObj); // Set the commentObj as the pinned comment
        fetch(`${backendUrl}/api/comments/pin_comment`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
                comment_id: commentObj.id,
                comment_section_id: commentObj.comment_section_id,
                commenter_id: commentObj.commenter_id,
            }),
        })
        setActiveDropdown(false);
    }

    const handleDelete = async () => {
        // Modify the commentObj to reflect deletion
        commentObj = {
            ...commentObj,
            is_deleted: true,
            content: null,
            attachment: null,
            is_edited: false,
            commenter_id: null,
            commenter: {
                user_id: null,
                user_name: null,
                user_display_name: null,
                user_pfp: null,
                user_bio: null,
            },
        };

        if (commentObj.level <= 2) {
            setComments(comments.map((comment: Comment) => {
                console.log(comment.id, commentObj.id);
                if (comment.id === commentObj.id) {
                return commentObj; // Update the specific comment
                }
                if (comment.replies.length > 0) {
                // Perform a recursive check for replies
                const updatedReplies = comment.replies.map((reply: Comment) => {
                    if (reply.id === commentObj.id) {
                    return commentObj; // Update the specific reply
                    }
                    if (reply.replies.length > 0) {
                    // Recursive call for nested replies
                    return {
                        ...reply,
                        replies: reply.replies.map((nestedReply: Comment) => {
                        if (nestedReply.id === commentObj.id) {
                            return commentObj; // Update the nested reply
                        }
                        return nestedReply; // Return other nested replies unchanged
                        }),
                    };
                    }
                    return reply; // Return other replies unchanged
                });
                return {
                    ...comment,
                    replies: updatedReplies, // Update the replies array
                };
                }
                return comment; // Return other comments unchanged
            }));
        };

        toast.success('Comment deleted succesfully! You may need to refresh to see changes.', {
            position: "bottom-right",
            autoClose: 5000,
            hideProgressBar: false,
            closeOnClick: false,
            pauseOnHover: true,
            draggable: true,
            progress: undefined,
            theme: "light",
            transition: Bounce,
            });

        // Send a request to delete the comment
        try {
            const response = await fetch(`${backendUrl}/api/comments/delete_comment`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
                comment_id: commentObj.id,
                comment_section_id: commentObj.comment_section_id,
                commenter_id: userData?.userId,
            }),
            });

            if (!response.ok) {
            throw new Error('Failed to delete the comment');
            }
        } catch (error) {
            console.error('Error deleting comment:', error);
        }

        setActiveDropdown(false);
    }


    // Calculate position when dropdown opens
    useEffect(() => {
        if (activeDropdown && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            setDropdownPosition({
                top: rect.bottom + window.scrollY,
                left: rect.right - 80 + window.scrollX // 120px is min-width of dropdown
            });
        }
    }, [activeDropdown]);
    
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node) &&
                buttonRef.current && !buttonRef.current.contains(event.target as Node)) {
                setActiveDropdown(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    const copyLink = () => {
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.delete('highlight');
        currentUrl.searchParams.append('highlight', commentId.toString());
        const url = currentUrl.toString();
        navigator.clipboard.writeText(url).then(() => {
            toast.success('Link copied to clipboard.', {
                position: "bottom-right",
                autoClose: 5000,
                hideProgressBar: false,
                closeOnClick: false,
                pauseOnHover: true,
                draggable: true,
                progress: undefined,
                theme: "light",
                transition: Bounce,
                });
    
        }).catch(err => {
            console.error('Failed to copy link: ', err);
        });

        setActiveDropdown(false);
    };

    console.log("=============================");
    console.log(userData?.userId);
    console.log(commentObj.commenter_id);
    console.log(commentObj.content);
    console.log(userData?.userId === commentObj.commenter_id);

    return (
        <div className="comment-actions">
            <button 
                ref={buttonRef}
                className="text-gray-400 hover:text-gray-600 transition-all px-2"
                onClick={() => setActiveDropdown(!activeDropdown)}
            >
                •••
            </button>
            
            {activeDropdown && typeof window !== 'undefined' && createPortal(
                <motion.div 
                    ref={dropdownRef}
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute bg-white border rounded-lg shadow-lg py-1 z-50"
                    style={{ 
                        top: `${dropdownPosition.top}px`,
                        left: `${dropdownPosition.left}px`,
                    }}
                >
                    {userData && (
                        <button className="block text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 w-full">
                            Report
                        </button>
                    )}
                    {!commentObj.is_deleted && (
                        <button className="block text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 w-full" onClick={copyLink}>
                            Share
                        </button>
                    )}
                    {/* Only show "Edit" button if the commenter is the logged-in user */}
                    {userData && commentObj.commenter_id === userData.userId && (
                        <button 
                            className="block text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 w-full" 
                            onClick={handleEdit}
                        >
                            Edit
                        </button>
                    )}
                    {!commentObj.is_deleted && ((userData && commentObj.commenter_id === userData.userId) || userData?.isModerator) && (
                        <button 
                            className="block text-left px-4 py-2 text-sm text-red-700 hover:bg-gray-50 w-full" 
                            onClick={handleDelete}
                        >
                            Delete
                        </button>
                    )}
                    {userData?.isModerator && !commentObj.is_deleted && (
                        <button 
                            className="block text-left px-4 py-2 text-sm text-cyan-700 hover:bg-gray-50 w-full" 
                            onClick={handlePin}
                        >
                            Pin
                        </button>
                    )}
                </motion.div>,
                document.body // Render to document.body to avoid clipping
            )}

            <ToastContainer
                position="bottom-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick={false}
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="light"
                transition={Bounce}
            />
        </div>
    );
};
