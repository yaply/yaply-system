import { motion } from 'framer-motion';
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Comment, UserData } from '../types';

import { Bounce, toast } from 'react-toastify';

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

    const [showReportPopup, setShowReportPopup] = useState<boolean>(false);
    const reportPopupRef = useRef<HTMLDivElement>(null);
    const [reported, setReported] = useState<string[]>([]); // uuid$$$<<<>>>...website/yaply

    const [showReportYaplyPopup, setShowReportYaplyPopup] = useState<boolean>(false);
    const [showReportWebsitePopup, setShowReportWebsitePopup] = useState<boolean>(false);

    const reportYaplyPopupRef = useRef<HTMLDivElement>(null);
    const reportWebsitePopupRef = useRef<HTMLDivElement>(null);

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

            if (unbanPopupRef.current && !unbanPopupRef.current.contains(event.target as Node)) {
                setShowUnbanPopup(false);
            }

            if (reportPopupRef.current && !reportPopupRef.current.contains(event.target as Node)) {
                setShowReportPopup(false);
            }

            if (reportYaplyPopupRef.current && !reportYaplyPopupRef.current.contains(event.target as Node)) {
                closeReportPopup("yaply");
            }

            if (reportWebsitePopupRef.current && !reportWebsitePopupRef.current.contains(event.target as Node)) {
                closeReportPopup("website");
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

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

    const handleReportPopup = () => {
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
    }

    const handleSubmitReport = async (type: string) => {
        let report_reason_if_null;

        if (type === "yaply") {
            setReported((prev) => [...prev, commentObj.commenter_id + "$$$<<<>>>..." + "yaply"]);
            closeReportPopup(type);

            if (!reportReason) {
                report_reason_if_null = "User is not following Yaply's Terms of Service or Guidelines."
            }
        } else if (type === "website") {
            setReported((prev) => [...prev, commentObj.commenter_id + "$$$<<<>>>..." + "website"]);
            closeReportPopup(type);

            if (!reportReason) {
                report_reason_if_null = "User is spamming.";
            }
        }

        const payload = {
            reported_uuid: commentObj.commenter_id,
            selected_reason: reportReason || report_reason_if_null,
            type_report: type,
            details: reportDetails || "No additional details provided.",
            comment_section_id: commentObj.comment_section_id,
            comment_id: commentObj.id.toString(),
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
                toast.success('Report sent successfully.', {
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
                toast.error(`Error while submitting report: ${data.message}`, {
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
            console.error('Error while submitting report:', error);

            toast.error('An unexpected error occurred while submitting the report.', {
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


    return (
        <div className="comment-actions">
            <button 
                ref={buttonRef}
                className="text-text-secondary/70 hover:text-text-primary transition-all px-2"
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
                    className="absolute bg-foreground border border-border rounded-lg shadow-lg py-1 z-50"
                    style={{ 
                    top: `${dropdownPosition.top}px`,
                    left: `${dropdownPosition.left}px`,
                }}
                >
                {!commentObj.is_deleted && userData && (
                    <button className="block text-left px-4 py-2 text-sm text-text-primary hover:bg-foreground-hover w-full" onClick={handleReportPopup}>
                        Report
                    </button>
                )}
                {!commentObj.is_deleted && (
                    <button className="block text-left px-4 py-2 text-sm text-text-primary hover:bg-foreground-hover w-full" onClick={copyLink}>
                        Share
                    </button>
                )}
                {
                    !commentObj.is_deleted &&
                    userData &&
                    commentObj.commenter_id === userData.userId &&
                    !userData.isBanned &&
                    (
                    !isCommentSectionLocked ||
                    (isCommentSectionLocked && userData.isModerator)
                ) && (
                <button 
                    className="block text-left px-4 py-2 text-sm text-text-primary hover:bg-foreground-hover w-full" 
                    onClick={handleEdit}
                >
                    Edit
                </button>
                )}
                {!commentObj.is_deleted && ((userData && commentObj.commenter_id === userData.userId && !userData?.isBanned) || userData?.isModerator) && (
                    <button 
                        className="block text-left px-4 py-2 text-sm text-red-600 dark:text-red-500 hover:bg-foreground-hover w-full" 
                        onClick={handleDelete}
                    >
                        Delete
                    </button>
                )}
                {userData?.isModerator && !commentObj.is_deleted && (
                    <button 
                        className="block text-left px-4 py-2 text-sm text-cyan-600 dark:text-cyan-500 hover:bg-foreground-hover w-full" 
                        onClick={handlePin}
                    >
                        Pin
                    </button>
                )}
                {!commentObj.is_deleted && userData?.isModerator && userData?.userId !== commentObj.commenter_id && commentObj.commenter.bans !== undefined && commentObj.commenter.bans.length > 0 && (
                    <button 
                        className="block text-left px-4 py-2 text-sm text-green-600 dark:text-green-500 hover:bg-foreground-hover w-full" 
                        onClick={handleUnbanPopup}
                    >
                        Unban
                    </button>
                )}
                {!commentObj.is_deleted && userData?.isModerator && userData?.userId !== commentObj.commenter_id && commentObj.commenter.bans !== undefined && commentObj.commenter.bans.length === 0 && (
                    <button 
                        className="block text-left px-4 py-2 text-sm text-red-600 dark:text-red-500 hover:bg-foreground-hover w-full" 
                        onClick={handleBanPopup}
                    >
                        Ban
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
                            href={`/u/${commentObj.commenter.bans?.[0].issued_by.user_name}`} 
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

            {showReportPopup && (
            <motion.div 
                className="fixed inset-0 flex items-center justify-center bg-black/60 dark:bg-black/70 z-50 overflow-hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onAnimationStart={() => document.body.style.overflow = 'hidden'}
                onAnimationComplete={() => document.body.style.overflow = ''}
            >
                <div className="bg-foreground rounded-lg shadow-lg border border-border p-6 relative" ref={reportPopupRef}>
                    <button 
                        className="absolute top-2 right-2 text-text-secondary/70 hover:text-text-primary"
                        onClick={() => setShowReportPopup(false)}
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
                    <div className="mt-4 bg-background p-4 rounded-md border border-border">
                        {commentObj.content && (
                            <p className="text-text-primary mb-2">{commentObj.content}</p>
                        )}
                        {commentObj.attachment && (
                        <img 
                            src={commentObj.attachment} 
                            alt="Attachment" 
                            className="max-w-full rounded-md"
                        />
                        )}
                    </div>
                    <div className="mt-6 space-y-4">
                        <button 
                            className={`px-4 py-2 rounded w-full text-white ${
                                reported.some(item => {
                                    const parts = item.split("$$$<<<>>>...");
                                    return parts[0] === commentObj.commenter_id && parts[1] === "website";
                                })
                                    ? "bg-gray-400 cursor-not-allowed"
                                    : "bg-blue-500 hover:bg-blue-600"
                            }`}
                            onClick={() => handleReportPagination("website")}
                            disabled={reported.some(item => {
                                const parts = item.split("$$$<<<>>>...");
                                return parts[0] === commentObj.commenter_id && parts[1] === "website";
                            })}
                            title={
                                reported.some(item => {
                                    const parts = item.split("$$$<<<>>>...");
                                    return parts[0] === commentObj.commenter_id && parts[1] === "website";
                                })
                                    ? "You've already submitted a report. Please wait patiently."
                                    : undefined
                            }
                        >
                            Report to Website Moderators
                        </button>
                        <button 
                            className={`px-4 py-2 rounded w-full text-white ${
                                reported.some(item => {
                                    const parts = item.split("$$$<<<>>>...");
                                    return parts[0] === commentObj.commenter_id && parts[1] === "yaply";
                                })
                                    ? "bg-gray-400 cursor-not-allowed"
                                    : "bg-purple-500 hover:bg-purple-600"
                            }`}
                            onClick={() => handleReportPagination("yaply")}
                            disabled={reported.some(item => {
                                const parts = item.split("$$$<<<>>>...");
                                return parts[0] === commentObj.commenter_id && parts[1] === "yaply";
                            })}
                            title={
                                reported.some(item => {
                                    const parts = item.split("$$$<<<>>>...");
                                    return parts[0] === commentObj.commenter_id && parts[1] === "yaply";
                                })
                                    ? "You've already submitted a report. Please wait patiently."
                                    : undefined
                            }
                        >
                            Report to Yaply's team
                        </button>
                    </div>
                    <div className="mt-4 text-center">
                        <a 
                            href="/help/difference-in-reports" 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="text-primary hover:underline text-sm"
                        >
                            What's the difference?
                        </a>
                    </div>
                </div>
            </motion.div>
            )}

            {showReportYaplyPopup && (
            <motion.div 
                className="fixed inset-0 flex items-center justify-center bg-black/60 dark:bg-black/70 z-50 overflow-hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onAnimationStart={() => document.body.style.overflow = 'hidden'}
                onAnimationComplete={() => document.body.style.overflow = ''}
            >
                <div className="bg-foreground rounded-lg shadow-lg border border-border p-6 relative" ref={reportYaplyPopupRef}>
                    <button 
                        className="absolute top-2 right-2 text-text-secondary/70 hover:text-text-primary"
                        onClick={() => closeReportPopup("yaply")}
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
                    <div className="mt-4 bg-background p-4 rounded-md border border-border">
                        {commentObj.content && (
                            <p className="text-text-primary mb-2">{commentObj.content}</p>
                        )}
                        {commentObj.attachment && (
                        <img 
                            src={commentObj.attachment} 
                            alt="Attachment" 
                            className="max-w-full rounded-md"
                        />
                        )}
                    </div>
                    <div className="mt-6 space-y-4">
                        <label className="block text-sm font-medium text-text-secondary">
                            Reason for reporting (required):
                        </label>
                        <div className="space-y-2">
                            <div>
                                <input 
                                    type="radio" 
                                    id="reason1" 
                                    name="reportReason" 
                                    value="User is not following Yaply's Terms of Service or Guidelines." 
                                    onChange={(e) => setReportReason(e.target.value)} 
                                    checked={reportReason === "User is not following Yaply's Terms of Service or Guidelines." || reportReason === null}

                                />
                                <label htmlFor="reason1" className="ml-2 text-text-primary">
                                    User is not following Yaply's Terms of Service or Guidelines.
                                </label>
                            </div>
                            <div>
                                <input 
                                    type="radio" 
                                    id="reason2" 
                                    name="reportReason" 
                                    value="User is under the age of 13." 
                                    onChange={(e) => setReportReason(e.target.value)} 
                                    checked={reportReason === "User is under the age of 13."}
                                />
                                <label htmlFor="reason2" className="ml-2 text-text-primary">
                                    User is under the age of 13.
                                </label>
                            </div>
                            <div>
                                <input 
                                    type="radio" 
                                    id="reason3" 
                                    name="reportReason" 
                                    value="I do not agree with this user." 
                                    onChange={(e) => setReportReason(e.target.value)} 
                                    checked={reportReason === "I do not agree with this user."}
                                />
                                <label htmlFor="reason3" className="ml-2 text-text-primary">
                                    I do not agree with this user.
                                </label>
                            </div>
                        </div>
                    </div>
                    <div className="mt-4">
                        <label className="block text-sm font-medium text-text-secondary">
                            Additional details (optional, max 300 characters):
                        </label>
                        <textarea
                            className="mt-1 block w-full border-border bg-background text-text-primary rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm"
                            rows={3}
                            maxLength={300}
                            value={reportDetails || ''}
                            onChange={(e) => setReportDetails(e.target.value)}
                        />
                    </div>
                    <div className="mt-6">
                        <button 
                            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded w-full"
                            onClick={() => handleSubmitReport("yaply")}
                        >
                            Submit Report
                        </button>
                        <p className="mt-2 text-sm text-red-600">
                            (!) False reports will lead to losing your ability to report.
                        </p>
                    </div>
                </div>
            </motion.div>
            )}

            {showReportWebsitePopup && (
            <motion.div 
                className="fixed inset-0 flex items-center justify-center bg-black/60 dark:bg-black/70 z-50 overflow-hidden"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onAnimationStart={() => document.body.style.overflow = 'hidden'}
                onAnimationComplete={() => document.body.style.overflow = ''}
            >
                <div className="bg-foreground rounded-lg shadow-lg border border-border p-6 relative" ref={reportWebsitePopupRef}>
                    <button 
                        className="absolute top-2 right-2 text-text-secondary/70 hover:text-text-primary"
                        onClick={() => closeReportPopup("website")}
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
                    <div className="mt-4 bg-background p-4 rounded-md border border-border">
                        {commentObj.content && (
                            <p className="text-text-primary mb-2">{commentObj.content}</p>
                        )}
                        {commentObj.attachment && (
                        <img 
                            src={commentObj.attachment} 
                            alt="Attachment" 
                            className="max-w-full rounded-md"
                        />
                        )}
                    </div>
                    <div className="mt-6 space-y-4">
                        <label className="block text-sm font-medium text-text-secondary">
                            Reason for reporting (required):
                        </label>
                        <div className="space-y-2">
                            <div>
                                <input 
                                    type="radio" 
                                    id="reason1" 
                                    name="reportReason" 
                                    value="User is spamming." 
                                    onChange={(e) => setReportReason(e.target.value)} 
                                    checked={reportReason === "User is spamming." || reportReason === null}

                                />
                                <label htmlFor="reason1" className="ml-2 text-text-primary">
                                    User is spamming.
                                </label>
                            </div>
                            <div>
                                <input 
                                    type="radio" 
                                    id="reason2" 
                                    name="reportReason" 
                                    value="User is breaking website rules." 
                                    onChange={(e) => setReportReason(e.target.value)} 
                                    checked={reportReason === "User is breaking website rules."}
                                />
                                <label htmlFor="reason2" className="ml-2 text-text-primary">
                                    User is breaking website rules.
                                </label>
                            </div>
                            <div>
                                <input 
                                    type="radio" 
                                    id="reason3" 
                                    name="reportReason" 
                                    value="I do not agree with this user." 
                                    onChange={(e) => setReportReason(e.target.value)} 
                                    checked={reportReason === "I do not agree with this user."}
                                />
                                <label htmlFor="reason3" className="ml-2 text-text-primary">
                                    I do not agree with this user.
                                </label>
                            </div>
                        </div>
                    </div>
                    <div className="mt-4">
                        <label className="block text-sm font-medium text-text-secondary">
                            Additional details (optional, max 300 characters):
                        </label>
                        <textarea
                            className="mt-1 block w-full border-border bg-background text-text-primary rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm"
                            rows={3}
                            maxLength={300}
                            value={reportDetails || ''}
                            onChange={(e) => setReportDetails(e.target.value)}
                        />
                    </div>
                    <div className="mt-6">
                        <button 
                            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded w-full"
                            onClick={() => handleSubmitReport("website")}
                        >
                            Submit Report
                        </button>
                        <p className="mt-2 text-sm text-red-600">
                            (!) False reports will lead to losing your ability to report.
                        </p>
                    </div>
                </div>
            </motion.div>
            )}
        </div>
    );
};
