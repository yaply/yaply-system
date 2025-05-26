import { motion } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Comment, UserData } from '../types';
import { sanitizeComment } from "../hooks/useSanitizeComment";

import { Bounce, toast } from 'react-toastify';
import { 
    RiFlagLine, 
    RiShareLine, 
    RiPencilLine, 
    RiDeleteBinLine, 
    RiPushpinLine, 
    RiUserFollowLine, 
    RiUserForbidLine 
} from 'react-icons/ri';

interface CommentActionsProps {
    commentId: number;
    commentObj: Comment;
    editingId: number | null;
    setEditingId: (value: number | null) => void;
    userData: UserData | null;
    setComments: (value: Comment[]) => void;
    comments: Comment[];
    setPinnedComment: (value: Comment | null) => void;
    isCommentSectionLocked: boolean;
}

const DATE_MAPPINGS_UNIX_TIMESTAMP = {
    "1 day": 86_400,
    "7 days": 604_800,
    "14 days": 1_209_600,
    "28 days": 2_419_200
}

export const CommentActions = ({ commentId, commentObj, editingId, setEditingId, userData, setComments, comments, setPinnedComment, isCommentSectionLocked }: CommentActionsProps) => {
    const [activeDropdown, setActiveDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });
    const [showUnbanPopup, setShowUnbanPopup] = useState<boolean>(false);
    const unbanPopupRef = useRef<HTMLDivElement>(null);
    const [showBanPopup, setShowBanPopup] = useState<boolean>(false);
    const banPopupRef = useRef<HTMLDivElement>(null);
    const [banReason, setBanReason] = useState<string | null>(null);
    const [banDuration, setBanDuration] = useState<keyof typeof DATE_MAPPINGS_UNIX_TIMESTAMP | "Forever" | null>("1 day");
    const [deleteComments, setDeleteComments] = useState<"1 day" | "7 days" | "14 days" | "Don't delete comments" | null>("Don't delete comments")

/*     const [showReportPopup, setShowReportPopup] = useState<boolean>(false); */
    const [reportModalState, setReportModalState] = useState<{
        isOpen: boolean;
        step: 'initial' | 'website_reason' | 'yaply_reason';
        targetComment: Comment | null;
    }>({ isOpen: false, step: 'initial', targetComment: null });

    const reportPopupRef = useRef<HTMLDivElement>(null); // This ref can be reused for the new unified modal
    const [reported, setReported] = useState<string[]>([]); // uuid$$$<<<>>>...website/yaply

/*     const [showReportYaplyPopup, setShowReportYaplyPopup] = useState<boolean>(false); */
/*     const [showReportWebsitePopup, setShowReportWebsitePopup] = useState<boolean>(false); */



/*     const reportYaplyPopupRef = useRef<HTMLDivElement>(null);
    const reportWebsitePopupRef = useRef<HTMLDivElement>(null); */

    const [reportReason, setReportReason] = useState<string | null>(null);
    const [reportDetails, setReportDetails] = useState<string | null>(null);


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
        if (commentObj.is_deleted) {
            return; // Do not allow deleting if the comment is deleted
        }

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

            if (unbanPopupRef.current && !unbanPopupRef.current.contains(event.target as Node) && showUnbanPopup) { // check showUnbanPopup
                setShowUnbanPopup(false);
            }
            
            if (banPopupRef.current && !banPopupRef.current.contains(event.target as Node) && showBanPopup) { // check showBanPopup
                setShowBanPopup(false);
            }

            // Updated for the new unified report modal
            if (reportModalState.isOpen && reportPopupRef.current && !reportPopupRef.current.contains(event.target as Node)) {
                closeReportModal();
            }

            // REMOVE THESE (as they are replaced by the unified modal logic):
            // if (reportYaplyPopupRef.current && !reportYaplyPopupRef.current.contains(event.target as Node)) {
            //     closeReportPopup("yaply"); // This function is removed
            // }
            // if (reportWebsitePopupRef.current && !reportWebsitePopupRef.current.contains(event.target as Node)) {
            //     closeReportPopup("website"); // This function is removed
            // }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [activeDropdown, showUnbanPopup, showBanPopup, reportModalState.isOpen]); // Add dependencies

    const copyLink = () => {
        if (commentObj.is_deleted) {
            return; // Do not allow copying link if the comment is deleted
        }

        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.delete('highlight');
        currentUrl.searchParams.append('highlight', commentId.toString());
        const url = currentUrl.toString();
        navigator.clipboard.writeText(url).then(() => {
    
        }).catch(err => {
            console.error('Failed to copy link: ', err);
        });

        toast.success('Link copied to clipboard.', {
            position: "bottom-right",
            autoClose: 5000,
            theme: "light",
            transition: Bounce,
            });

        setActiveDropdown(false);
    };

    const handleUnbanPopup = () => {
        setActiveDropdown(false);
        setShowUnbanPopup((prev) => !prev)
    }

    const handleUnban = async () => {
        if (commentObj.is_deleted) {
            return; // Do not allow unbanning if the comment is deleted
        }

        const payload = {
            website_id: commentObj.comment_section_id.split("$$$<<<>>>...")[0],
            user_id: userData?.userId,
            banned_user_id: commentObj.commenter?.user_id,
        };

        try {
            const response = await fetch(`${backendUrl}/api/website/moderation/unban`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (response.ok) {
                setShowUnbanPopup(false);
                
                toast.success('User unbanned successfully. You may need to refresh to see changes.', {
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
            } else {
                setShowUnbanPopup(false);

                toast.error(`Error while unbanning user: ${data.message}`, {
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
            }
        } catch (error) {
            console.error('Error while unbanning user:', error);

            setShowUnbanPopup(false);

            toast.error('An unexpected error occurred while unbanning the user.', {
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
        }
    }


    const handleBanPopup = () => {
        setActiveDropdown(false);
        setShowBanPopup((prev) => !prev)
    }

    const handleBan = async () => {
        if (commentObj.is_deleted) {
            return; // Do not allow banning if the comment is deleted
        }

        const payload = {
            website_id: commentObj.comment_section_id.split("$$$<<<>>>...")[0],
            user_id: userData?.userId,
            banned_user_id: commentObj.commenter?.user_id,
            ban_reason: banReason ? banReason : "No reason provided.",
            ban_permanent: banDuration === "Forever" ? true : false,
            ban_for_time: banDuration && banDuration !== "Forever" ? DATE_MAPPINGS_UNIX_TIMESTAMP[banDuration] : null,
            delete_comments: deleteComments,
        };

        try {
            const response = await fetch(`${backendUrl}/api/website/moderation/ban`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (response.ok) {
                setShowBanPopup(false);
                
                toast.success('User banned successfully. You may need to refresh to see changes.', {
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
            } else {
                setShowBanPopup(false);

                toast.error(`Error while banning user: ${data.message}`, {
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
            }
        } catch (error) {
            console.error('Error while banning user:', error);

            setShowBanPopup(false);

            toast.error('An unexpected error occurred while banning the user. Contact support if this issue persists.', {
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
        }
    }

/*     const handleReportPopup = () => {
        setActiveDropdown(false);
        setShowReportPopup((prev) => !prev)
    }

    const handleReportPagination = (type: string) => {
        setShowReportPopup((prev) => !prev);
        if (type === "yaply") {
            setShowReportYaplyPopup((prev) => !prev);
        } else if (type === "website") {
            setShowReportWebsitePopup((prev) => !prev);
        }
    }

    const closeReportPopup = (type: string) => {
        if (type === "yaply") {
            setShowReportYaplyPopup((prev) => !prev);
        } else if (type === "website") {
            setShowReportWebsitePopup((prev) => !prev);
        }
        setReportReason(null);
        setReportDetails(null);
    } */

const openReportModal = (commentToReport: Comment) => {
        if (commentToReport.is_deleted) return;
        // Set default reason based on the first step if needed, or clear them
        setReportReason(null); // Clear previous reason
        setReportDetails(''); // Clear previous details
        setReportModalState({ isOpen: true, step: 'initial', targetComment: commentToReport });
    };

    const closeReportModal = () => {
        setReportModalState({ isOpen: false, step: 'initial', targetComment: null });
        // Optionally reset reason and details here too if not done elsewhere
        setReportReason(null);
        setReportDetails('');
    };

    const navigateReportStep = (nextStep: 'initial' | 'website_reason' | 'yaply_reason') => {
        // Set default reason when navigating to a reason step
        if (nextStep === 'website_reason' && reportReason === null) {
            setReportReason("User is spamming.");
        } else if (nextStep === 'yaply_reason' && reportReason === null) {
            setReportReason("User is not following Yaply's Terms of Service or Guidelines.");
        }
        setReportModalState(prev => ({ ...prev, step: nextStep }));
    };


    const handleSubmitReport = async (reportType: 'website' | 'yaply') => {
        // Ensure targetComment is available from the modal state
        if (!reportModalState.targetComment) {
            toast.error("Error: No comment selected for reporting.");
            return;
        }
        const currentTargetComment = reportModalState.targetComment;

        let report_reason_if_null = reportReason;

        if (!reportReason) { // If reportReason is still null, set default based on type
            if (reportType === "yaply") {
                report_reason_if_null = "User is not following Yaply's Terms of Service or Guidelines.";
            } else if (reportType === "website") {
                report_reason_if_null = "User is spamming.";
            }
        }

        const payload = {
            reported_uuid: currentTargetComment.commenter_id,
            selected_reason: report_reason_if_null,
            type_report: reportType,
            details: reportDetails || "No additional details provided.",
            comment_section_id: currentTargetComment.comment_section_id,
            comment_id: currentTargetComment.id.toString(),
        };

        try {
            const response = await fetch(`${backendUrl}/api/user/report`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (response.ok) {
                setReported((prev) => [...prev, currentTargetComment.commenter_id + "$$$<<<>>>..." + reportType]);
                toast.success('Report sent successfully.');
            } else {
                toast.error(`Error while submitting report: ${data.message}`);
            }
        } catch (error) {
            console.error('Error while submitting report:', error);
            toast.error('An unexpected error occurred while submitting the report.');
        }
        closeReportModal(); // Close modal after submission attempt
    };
    


    return (
        <div className="comment-actions">
            <button 
                ref={buttonRef}
                className="p-1 rounded-md text-text-secondary/70 hover:text-text-primary hover:bg-foreground-hover focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-1 focus:ring-offset-background transition-all px-2"
                onClick={() => setActiveDropdown(!activeDropdown)}
                aria-label="More actions"
                aria-expanded={activeDropdown}
                aria-haspopup="menu"
            >
                •••
            </button>
            
            {activeDropdown && typeof window !== 'undefined' && createPortal(
                <motion.div 
                    ref={dropdownRef}
                    initial={{ opacity: 0, y: -5, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -5, scale: 0.95 }}
                    transition={{ duration: 0.1 }}
                    className="absolute bg-popover border border-popover-border rounded-md shadow-lg py-1.5 z-50 min-w-[110px]"
                    style={{ 
                        top: `${dropdownPosition.top}px`,
                        left: `${dropdownPosition.left}px`,
                    }}
                    role="menu"
                >
                    {!commentObj.is_deleted && userData && (
                        <button 
                            className="flex items-center gap-x-2.5 w-full text-left px-3 py-1.5 text-sm text-popover-foreground hover:bg-foreground-hover rounded transition-colors" 
                            onClick={() => openReportModal(commentObj)}
                            role="menuitem"
                        >
                            <RiFlagLine size={16} className="text-text-secondary" />
                            <span>Report</span>
                        </button>
                    )}
                    {!commentObj.is_deleted && (
                        <button 
                            className="flex items-center gap-x-2.5 w-full text-left px-3 py-1.5 text-sm text-popover-foreground hover:bg-foreground-hover rounded transition-colors" 
                            onClick={copyLink}
                            role="menuitem"
                        >
                            <RiShareLine size={16} className="text-text-secondary" />
                            <span>Share</span>
                        </button>
                    )}
                    {
                        !commentObj.is_deleted &&
                        userData &&
                        commentObj.commenter_id === userData.userId &&
                        !userData.isBanned &&
                        (!isCommentSectionLocked || (isCommentSectionLocked && userData.isModerator)) && (
                        <button 
                            className="flex items-center gap-x-2.5 w-full text-left px-3 py-1.5 text-sm text-popover-foreground hover:bg-foreground-hover rounded transition-colors" 
                            onClick={handleEdit}
                            role="menuitem"
                        >
                            <RiPencilLine size={16} className="text-text-secondary" />
                            <span>Edit</span>
                        </button>
                    )}
                    {!commentObj.is_deleted && ((userData && commentObj.commenter_id === userData.userId && !userData?.isBanned) || userData?.isModerator) && (
                        <button 
                            className="flex items-center gap-x-2.5 w-full text-left px-3 py-1.5 text-sm text-red-600 dark:text-red-500 hover:bg-foreground-hover rounded transition-colors" 
                            onClick={handleDelete}
                            role="menuitem"
                        >
                            <RiDeleteBinLine size={16} /> {/* Icon will inherit text color */}
                            <span>Delete</span>
                        </button>
                    )}
                    {userData?.isModerator && !commentObj.is_deleted && (
                        <button 
                            className="flex items-center gap-x-2.5 w-full text-left px-3 py-1.5 text-sm text-cyan-600 dark:text-cyan-500 hover:bg-foreground-hover rounded transition-colors" 
                            onClick={handlePin}
                            role="menuitem"
                        >
                            <RiPushpinLine size={16} /> {/* Icon will inherit text color */}
                            <span>Pin</span>
                        </button>
                    )}
                    {!commentObj.is_deleted && userData?.isModerator && userData?.userId !== commentObj.commenter_id && commentObj.commenter.bans !== undefined && commentObj.commenter.bans.length > 0 && (
                        <button 
                            className="flex items-center gap-x-2.5 w-full text-left px-3 py-1.5 text-sm text-green-600 dark:text-green-500 hover:bg-foreground-hover rounded transition-colors" 
                            onClick={handleUnbanPopup}
                            role="menuitem"
                        >
                            <RiUserFollowLine size={16} /> {/* Icon will inherit text color */}
                            <span>Unban</span>
                        </button>
                    )}
                    {!commentObj.is_deleted && userData?.isModerator && userData?.userId !== commentObj.commenter_id && commentObj.commenter.bans !== undefined && commentObj.commenter.bans.length === 0 && (
                        <button 
                            className="flex items-center gap-x-2.5 w-full text-left px-3 py-1.5 text-sm text-red-600 dark:text-red-500 hover:bg-foreground-hover rounded transition-colors" 
                            onClick={handleBanPopup}
                            role="menuitem"
                        >
                            <RiUserForbidLine size={16} /> {/* Icon will inherit text color */}
                            <span>Ban</span>
                        </button>
                    )}
                </motion.div>,
                document.body
            )}

            {showUnbanPopup && (
            <motion.div 
                className="fixed inset-0 flex items-center justify-center bg-black/60 dark:bg-black/70 z-50 overflow-hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onAnimationStart={() => document.body.style.overflow = 'hidden'}
                onAnimationComplete={() => document.body.style.overflow = ''}
            >
                <div className="bg-foreground rounded-lg shadow-lg border border-border p-6 relative" ref={unbanPopupRef}> 
                    <button 
                        className="absolute top-2 right-2 text-text-secondary/70 hover:text-text-primary"
                        onClick={() => setShowUnbanPopup(false)}
                    >
                        ✕
                    </button>
                    <div className="text-center">
                        <img 
                            src={commentObj.commenter.user_pfp || '/default-avatar.png'} 
                            alt="User Profile" 
                            className="w-16 h-16 rounded-full mx-auto"
                        />
                        <h3 className="mt-2 text-lg font-semibold text-text-primary">{commentObj.commenter.user_display_name || 'Unknown User'}</h3>
                        <p className="text-text-secondary">@{commentObj.commenter.user_name || 'unknown'}</p>
                    </div>
                    <div className="mt-4">
                        <p className="text-sm text-text-primary">
                            Banned by: <a 
                            href={`${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/${commentObj.commenter.bans?.[0].issued_by.user_name}`} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-primary hover:underline"
                            >
                            @{commentObj.commenter.bans?.[0].issued_by.user_display_name}
                            </a>
                        </p>
                        <p className="text-sm text-text-primary">
                            Ban expires: {commentObj.commenter.bans?.[0].unban_at ? new Date(commentObj.commenter.bans?.[0].unban_at || "").toLocaleString(undefined, {year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short", }) : "Never"}
                        </p>
                        <p className="text-sm text-text-primary">
                            Reason: {commentObj.commenter.bans?.[0].reason || 'No reason provided'}
                        </p>
                    </div>
                    <div className="mt-6 flex justify-between">
                        <button 
                            className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded"
                            onClick={handleUnban}
                        >
                            Unban
                        </button>
                        <button 
                            className="bg-background hover:bg-foreground-hover border border-border text-text-primary px-4 py-2 rounded"
                            onClick={() => setShowUnbanPopup(false)}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </motion.div>
            )}

            {showBanPopup && (
            <motion.div 
                className="fixed inset-0 flex items-center justify-center bg-black/60 dark:bg-black/70 z-50 overflow-hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onAnimationStart={() => document.body.style.overflow = 'hidden'}
                onAnimationComplete={() => document.body.style.overflow = ''}
            >
                <div className="bg-foreground rounded-lg shadow-lg border border-border p-6 relative" ref={banPopupRef}> 
                    <button 
                        className="absolute top-2 right-2 text-text-secondary/70 hover:text-text-primary"
                        onClick={() => setShowBanPopup(false)}
                    >
                        ✕
                    </button>
                    <div className="text-center">
                    <img 
                        src={commentObj.commenter.user_pfp || '/default-avatar.png'} 
                        alt="User Profile" 
                        className="w-16 h-16 rounded-full mx-auto"
                    />
                    <h3 className="mt-2 text-lg font-semibold text-text-primary">{commentObj.commenter.user_display_name || 'Unknown User'}</h3>
                    <p className="text-text-secondary">@{commentObj.commenter.user_name || 'unknown'}</p>
                    </div>
                    <div className="mt-4">
                    <label className="block text-sm font-medium text-text-secondary">
                        Reason (optional, max 300 characters):
                    </label>
                    <textarea
                        className="mt-1 block w-full border-border bg-background text-text-primary rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm"
                        rows={3}
                        maxLength={300}
                        value={banReason || ''}
                        onChange={(e) => setBanReason(e.target.value)}
                    />
                    </div>
                    <div className="mt-4">
                    <label className="block text-sm font-medium text-text-secondary">
                        Ban Duration (required):
                    </label>
                    <select
                        className="mt-1 block w-full border-border bg-background text-text-primary rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm"
                        value={banDuration || '1 day'}
                        onChange={(e) => setBanDuration(e.target.value as keyof typeof DATE_MAPPINGS_UNIX_TIMESTAMP | "Forever" | null)}
                    >
                        <option value="1 day">1 day</option>
                        <option value="7 days">7 days</option>
                        <option value="14 days">14 days</option>
                        <option value="28 days">28 days</option>
                        <option value="Forever">Forever</option>
                    </select>
                    </div>
                    <div className="mt-4">
                    <label className="block text-sm font-medium text-text-secondary">
                        Delete comments (optional):
                    </label>
                    <select
                        className="mt-1 block w-full border-border bg-background text-text-primary rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm"
                        value={deleteComments || 'Don\'t delete comments'}
                        onChange={(e) => setDeleteComments(e.target.value as "1 day" | "7 days" | "14 days" | "Don't delete comments" | null)}
                    >
                        <option value="Don't delete comments">Don't delete comments</option>
                        <option value="1 day">1 day</option>
                        <option value="7 days">7 days</option>
                        <option value="14 days">14 days</option>
                    </select>
                    </div>
                    <div className="mt-6 flex justify-between">
                    <button 
                        className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded"
                        onClick={handleBan}
                    >
                        Ban
                    </button>
                    <button 
                        className="bg-background hover:bg-foreground-hover border border-border text-text-primary px-4 py-2 rounded"
                        onClick={() => setShowBanPopup(false)}
                    >
                        Cancel
                    </button>
                    </div>
                </div>
            </motion.div>
            )}

            {reportModalState.isOpen && reportModalState.targetComment && typeof window !== 'undefined' && createPortal(
                <motion.div
                    className="fixed inset-0 flex items-center justify-center bg-overlay z-[60] p-4" // Ensure z-index is high enough
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onAnimationStart={() => document.body.style.overflow = 'hidden'}
                    onAnimationComplete={() => { if (!reportModalState.isOpen) document.body.style.overflow = ''; }}
                >
                    <div className="bg-popover rounded-lg shadow-xl border border-popover-border p-5 sm:p-6 w-full max-w-md max-h-[90vh] overflow-y-auto flex flex-col" ref={reportPopupRef}>
                        <div className="flex justify-between items-center mb-4 shrink-0">
                            <h2 className="text-xl font-semibold text-popover-foreground">
                                {reportModalState.step === 'initial' && 'Report Comment'}
                                {reportModalState.step === 'website_reason' && 'Report to Website Moderators'}
                                {reportModalState.step === 'yaply_reason' && "Report to Yaply's Team"}
                            </h2>
                            <button
                                onClick={closeReportModal}
                                className="text-popover-foreground/70 hover:text-popover-foreground transition-colors p-1 rounded hover:bg-popover-hover"
                                aria-label="Close report dialog"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </svg>
                            </button>
                        </div>

                        {/* User and Comment Preview - Common to all steps */}
                        <div className="mb-4 p-3 bg-background border border-border rounded-md shrink-0">
                            <div className="flex items-center mb-2">
                                <img
                                    src={reportModalState.targetComment.commenter.user_pfp || '/default-avatar.png'}
                                    alt={`${reportModalState.targetComment.commenter.user_display_name || 'User'}'s profile picture`}
                                    className="w-8 h-8 rounded-full mr-2 object-cover"
                                    onError={(e) => (e.currentTarget.src = '/default-avatar.png')}
                                />
                                <div>
                                    <p className="text-sm font-medium text-text-primary">{reportModalState.targetComment.commenter.user_display_name || 'Unknown User'}</p>
                                    <p className="text-xs text-text-secondary">@{reportModalState.targetComment.commenter.user_name || 'unknown'}</p>
                                </div>
                            </div>
                            {reportModalState.targetComment.content && (
                                <p
                                    className="text-sm text-text-primary mb-1 whitespace-pre-wrap break-words max-h-24 overflow-y-auto"
                                    dangerouslySetInnerHTML={{ __html: sanitizeComment(reportModalState.targetComment.content.replace("/u/", `${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/`)) }}
                                />
                            )}
                            {reportModalState.targetComment.attachment && (
                                <img
                                    src={reportModalState.targetComment.attachment}
                                    alt="Comment attachment"
                                    className="max-w-full rounded-md max-h-32 object-contain mt-1"
                                />
                            )}
                        </div>

                        <div className="overflow-y-auto flex-grow">
                            {/* Step 1: Initial Selection */}
                            {reportModalState.step === 'initial' && (
                                <div className="space-y-3">
                                    <p className="text-sm text-text-secondary mb-3">Please select who you want to report this comment to:</p>
                                    <button
                                        className={`w-full px-4 py-2.5 rounded-md font-medium transition-opacity text-sm
                                            ${reported.some(item => item.startsWith(reportModalState.targetComment!.commenter_id + "$$$<<<>>>...") && item.endsWith("website"))
                                            ? "bg-text-secondary/30 text-text-secondary cursor-not-allowed"
                                            : "bg-primary text-primary-foreground hover:opacity-90"
                                        }`}
                                        onClick={() => navigateReportStep('website_reason')}
                                        disabled={reported.some(item => item.startsWith(reportModalState.targetComment!.commenter_id + "$$$<<<>>>...") && item.endsWith("website"))}
                                        title={reported.some(item => item.startsWith(reportModalState.targetComment!.commenter_id + "$$$<<<>>>...") && item.endsWith("website")) ? "You've already reported this to website moderators." : ""}
                                    >
                                        Report to Website Moderators
                                    </button>
                                    <button
                                        className={`w-full px-4 py-2.5 rounded-md font-medium transition-opacity text-sm
                                            ${reported.some(item => item.startsWith(reportModalState.targetComment!.commenter_id + "$$$<<<>>>...") && item.endsWith("yaply"))
                                            ? "bg-text-secondary/30 text-text-secondary cursor-not-allowed"
                                            : "bg-accent text-primary-foreground hover:opacity-90"
                                        }`}
                                        onClick={() => navigateReportStep('yaply_reason')}
                                        disabled={reported.some(item => item.startsWith(reportModalState.targetComment!.commenter_id + "$$$<<<>>>...") && item.endsWith("yaply"))}
                                        title={reported.some(item => item.startsWith(reportModalState.targetComment!.commenter_id + "$$$<<<>>>...") && item.endsWith("yaply")) ? "You've already reported this to Yaply's team." : ""}
                                    >
                                        Report to Yaply's Team
                                    </button>
                                    <div className="text-center mt-3">
                                        <a
                                            href="/help/difference-in-reports"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-sm text-primary hover:underline"
                                        >
                                            What's the difference?
                                        </a>
                                    </div>
                                </div>
                            )}

                            {/* Step 2: Reason and Details (Website or Yaply) */}
                            {(reportModalState.step === 'website_reason' || reportModalState.step === 'yaply_reason') && (
                                <form onSubmit={(e) => { e.preventDefault(); handleSubmitReport(reportModalState.step === 'website_reason' ? 'website' : 'yaply'); }}>
                                    <button
                                        type="button"
                                        onClick={() => navigateReportStep('initial')}
                                        className="text-sm text-primary hover:underline mb-3 inline-flex items-center"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 mr-1">
                                            <path fillRule="evenodd" d="M12.79 5.23a.75.75 0 01-.02 1.06L8.832 10l3.938 3.71a.75.75 0 11-1.04 1.08l-4.5-4.25a.75.75 0 010-1.08l4.5-4.25a.75.75 0 011.06.02z" clipRule="evenodd" />
                                        </svg>
                                        Back
                                    </button>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-text-secondary mb-1">
                                                Reason for reporting (required):
                                            </label>
                                            <div className="space-y-1">
                                                {(reportModalState.step === 'website_reason' ? [
                                                    { value: "User is spamming.", label: "User is spamming." },
                                                    { value: "User is breaking website rules.", label: "User is breaking website rules." },
                                                    { value: "I do not agree with this user.", label: "I do not agree with this user." }
                                                ] : [
                                                    { value: "User is not following Yaply's Terms of Service or Guidelines.", label: "User is not following Yaply's Terms of Service or Guidelines." },
                                                    { value: "User is under the age of 13.", label: "User is under the age of 13." },
                                                    { value: "I do not agree with this user.", label: "I do not agree with this user." }
                                                ]).map((reasonOpt, index) => (
                                                    <label htmlFor={`reason-${reportModalState.step}-${index}`} key={reasonOpt.value} className="flex items-center p-2.5 rounded-md hover:bg-foreground-hover cursor-pointer border border-border has-[:checked]:bg-primary-highlight has-[:checked]:border-primary transition-colors">
                                                        <input
                                                            type="radio"
                                                            id={`reason-${reportModalState.step}-${index}`}
                                                            name="reportReason"
                                                            value={reasonOpt.value}
                                                            onChange={(e) => setReportReason(e.target.value)}
                                                            checked={reportReason === reasonOpt.value}
                                                            className="h-4 w-4 text-primary border-border focus:ring-primary shrink-0"
                                                        />
                                                        <span className="ml-2.5 text-sm text-text-primary">{reasonOpt.label}</span>
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <label htmlFor="reportDetails" className="block text-sm font-medium text-text-secondary mb-1">
                                                Additional details (optional, max 300 characters):
                                            </label>
                                            <textarea
                                                id="reportDetails"
                                                className="mt-1 block w-full border-input-border bg-input text-input-foreground rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm p-2 text-sm"
                                                rows={3}
                                                maxLength={300}
                                                value={reportDetails || ''}
                                                onChange={(e) => setReportDetails(e.target.value)}
                                                placeholder="Provide more context if necessary..."
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-6">
                                        <button
                                            type="submit"
                                            className="w-full bg-danger hover:bg-danger-hover text-danger-text px-4 py-2.5 rounded-md font-medium text-sm"
                                            disabled={!reportReason} // Disable if no reason is selected
                                        >
                                            Submit Report
                                        </button>
                                        <p className="mt-2 text-xs text-center text-danger">
                                            (!) False reports may lead to restrictions on your ability to report.
                                        </p>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </motion.div>,
                document.body
            )}
            {/* Unified Report Modal END */}
        </div>
    );
};