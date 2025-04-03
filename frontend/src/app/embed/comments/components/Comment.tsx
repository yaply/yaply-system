import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useMemo, useCallback } from 'react';
import React from 'react'; // Import React
import { Comment as CommentType } from '../types'; // Adjust path
import { CommentActions } from './CommentActions';   // Adjust path
import { Reply } from './Reply';                   // Adjust path
import { ReplyForm } from './ReplyForm';             // Adjust path
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts'; // Adjust path

// --- Constants ---
const MAX_INDENT_LEVEL = 3; // Indent levels 0, 1, 2, 3. Level 4+ aligns with 3.
const INDENT_PIXELS_PER_LEVEL = 24; // Increased spacing for clarity
const DEFAULT_MAX_DISPLAY_DEPTH = 2; // Initial reply levels in normal view
const REFTECH_DELAY_MS = 400; // Delay before refetching after reply submit

// --- Helper: Format Timestamp (Robust Example) ---
function formatTimestamp(timeValue: string | number | Date): string {
    try {
        let dateTimestamp: number;
        if (timeValue instanceof Date) dateTimestamp = timeValue.getTime();
        else if (typeof timeValue === 'number') dateTimestamp = timeValue > 100000000000 ? timeValue : timeValue * 1000;
        else if (typeof timeValue === 'string') dateTimestamp = Date.parse(timeValue);
        else return "Invalid date type";
        if (isNaN(dateTimestamp)) return "Invalid date";

        const now = new Date();
        const commentDate = new Date(dateTimestamp);
        const diffInSeconds = Math.floor((now.getTime() - commentDate.getTime()) / 1000);

        if (diffInSeconds < 5) return "Just now";
        if (diffInSeconds < 60) return `${diffInSeconds}s ago`;
        if (diffInSeconds < 3600) { const m = Math.floor(diffInSeconds / 60); return `${m}m ago`; }
        if (diffInSeconds < 86400) { const h = Math.floor(diffInSeconds / 3600); return `${h}h ago`; }
        if (diffInSeconds < 604800) { const d = Math.floor(diffInSeconds / 86400); return `${d}d ago`; }

        const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };
        if (commentDate.getFullYear() !== now.getFullYear()) options.year = 'numeric';
        return commentDate.toLocaleDateString(undefined, options);
    } catch (e) {
        console.error("Error formatting timestamp:", e, "Input:", timeValue);
        return "Timestamp error";
    }
}

// --- Helper: Format Raw API Comment Data (Ensures Level) ---
// Added parentLevel parameter to correctly assign level during recursive formatting
const formatFetchedComment = (commentData: any, parentLevel: number): CommentType => {
    const currentLevel = parentLevel + 1;
    // console.log(`Formatting comment ${commentData.id}, parentLevel: ${parentLevel}, assigning level: ${currentLevel}`);
    return {
        id: commentData.id,
        author: commentData.author || "Unknown User",
        content: commentData.content || "",
        // Recursively format replies, passing the *current* level as the parentLevel for the next call
        replies: commentData.replies?.map((reply: any) => formatFetchedComment(reply, currentLevel)) || [],
        reply_count: commentData.reply_count ?? (commentData.replies?.length || 0),
        upvotes: commentData.upvotes || 0,
        downvotes: commentData.downvotes || 0,
        timestamp: formatTimestamp(commentData.commented_time || Date.now()),
        parent_comment_id: commentData.parent_comment_id,
        commented_time: commentData.commented_time,
        level: currentLevel, // Explicitly assign calculated level
    };
};


// --- Component Props Interface ---
interface CommentProps {
    comment: CommentType; // Expects level 0 for top-level comment passed in
    replyingTo: number | null;
    setReplyingTo: (id: number | null) => void;
    onReplySubmit: (text: string, parentId: number) => Promise<void>; // Make async if optimistic updates needed later
    insertFormat: (format: string, isReply?: boolean) => void;
    onVote: (commentId: number, voteType: 'up' | 'down' | null) => void;
    votes: Record<number, 'up' | 'down' | null>;
    isAuthor?: boolean;
    index?: number;
    totalComments?: number;
    onNavigateComment?: (index: number) => void;
    id: string; // HTML id for the main comment element
    isActive?: boolean;
    commentSectionId: string;
    sortKey?: string;
    maxDisplayDepth?: number;
}

// --- The Comment Component ---
export const Comment = ({
    comment,
    replyingTo,
    setReplyingTo,
    onReplySubmit,
    insertFormat,
    onVote,
    votes = {},
    isAuthor = false,
    index,
    totalComments,
    onNavigateComment,
    id,
    isActive = false,
    commentSectionId,
    sortKey,
    maxDisplayDepth = DEFAULT_MAX_DISPLAY_DEPTH,
}: CommentProps) => {

    // --- State ---
    const [isMainCollapsed, setIsMainCollapsed] = useState(false); // For normal view main comment
    const [collapsedReplies, setCollapsedReplies] = useState<Record<string, boolean>>({}); // For individual replies (both views)
    const [isEditing, setIsEditing] = useState(false); // For editing main comment content
    const [viewMode, setViewMode] = useState<'normal' | 'focused'>('normal'); // Control display mode

    // State specific to the focused thread view
    const [focusedThreadData, setFocusedThreadData] = useState<{
        parentId: number;
        parentLevel: number; // Level of the comment *whose* children we are focusing on
        replies: CommentType[];
        isLoading: boolean;
        error: string | null;
    } | null>(null);

    // State for keyboard navigation within visible replies (normal view only)
    const [activeReplyId, setActiveReplyId] = useState<number | null>(null);

    // --- Derived State & Memos ---

    // Ensure the base comment passed in has level 0 if not already set
    const baseComment = useMemo(() => ({
        ...comment,
        level: comment.level ?? 0,
    }), [comment]);

    const currentMainVote = useMemo(() => votes[baseComment.id] ?? null, [votes, baseComment.id]);
    const displayTimestamp = useMemo(() => baseComment.timestamp || formatTimestamp(baseComment.commented_time), [baseComment.timestamp, baseComment.commented_time]);

    // Visible reply IDs for keyboard nav (only relevant in normal view)
    const visibleReplyIds = useMemo(() => {
        const flattenVisible = (replies: CommentType[], currentLevel: number, parentIsCollapsed: boolean): number[] => {
            let ids: number[] = [];
            if (!Array.isArray(replies) || parentIsCollapsed) return ids;

            for (const reply of replies) {
                const isReplyCollapsed = !!collapsedReplies[reply.id.toString()];
                ids.push(reply.id);
                 // Only recurse if the reply isn't collapsed and we're within the normal display depth
                 if (!isReplyCollapsed && currentLevel < maxDisplayDepth) {
                    ids = [...ids, ...flattenVisible(reply.replies, currentLevel + 1, isReplyCollapsed)];
                }
            }
            return ids;
        };
         // Only calculate if active and in normal view
         return isActive && viewMode === 'normal' ? flattenVisible(baseComment.replies, 0, isMainCollapsed) : [];
    }, [baseComment.replies, collapsedReplies, isActive, isMainCollapsed, viewMode, maxDisplayDepth]);

    const currentReplyNavIndex = useMemo(() => {
        if (!activeReplyId) return -1;
        return visibleReplyIds.indexOf(activeReplyId);
    }, [activeReplyId, visibleReplyIds]);

    // --- Effects ---

    // Reset component state when the base comment ID changes (e.g., sorting)
    useEffect(() => {
        setViewMode('normal');
        setFocusedThreadData(null);
        setIsMainCollapsed(false);
        setCollapsedReplies({});
        setActiveReplyId(null);
        setIsEditing(false);
    }, [baseComment.id, sortKey]);

    // Reset active reply when main comment becomes inactive or collapses (in normal view)
    useEffect(() => {
        if (viewMode === 'normal' && (!isActive || isMainCollapsed)) {
            setActiveReplyId(null);
        }
    }, [isActive, isMainCollapsed, viewMode]);

    // Scroll active elements into view
     useEffect(() => {
        if (!isActive) return;

        let elementToScrollId: string | null = null;

        if (viewMode === 'focused') {
            // When focused, just scroll the main container of this comment into view
            elementToScrollId = id;
        } else if (activeReplyId) {
            elementToScrollId = `reply-${activeReplyId}`; // Target active reply
        } else {
            elementToScrollId = id; // Target main comment container
        }

        if (elementToScrollId) {
            const element = document.getElementById(elementToScrollId);
            if (element) {
                const scrollTimer = setTimeout(() => {
                    element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    element.classList.add('comment-active-highlight');
                    setTimeout(() => element.classList.remove('comment-active-highlight'), 1500);
                }, 50);
                return () => clearTimeout(scrollTimer);
            }
        }
    }, [isActive, activeReplyId, id, viewMode]); // Rerun on viewMode change too

    // --- Data Fetching ---
    const fetchAndFocusThread = useCallback(async (targetParentId: number, targetParentLevel: number) => {
        console.log(`Attempting to fetch and focus on thread for parentId: ${targetParentId}, level: ${targetParentLevel}`);

        // Set initial loading state for the focused view
        setFocusedThreadData({
            parentId: targetParentId,
            parentLevel: targetParentLevel,
            replies: [], // Start with empty replies
            isLoading: true,
            error: null,
        });
        setViewMode('focused'); // Switch view immediately (shows loading state)
        setActiveReplyId(null); // Clear reply nav focus

        const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
        if (!backendUrl) {
            console.error("Backend URL missing.");
            setFocusedThreadData(prev => prev ? { ...prev, isLoading: false, error: "Config error: Backend URL missing." } : null);
            return;
        }

        try {
            const apiUrl = `${backendUrl}/api/comments/get_comments?comment_section_id=${encodeURIComponent(commentSectionId)}&parent_comment_id=${targetParentId}&sort=${sortKey || ''}`;
            console.log(`Fetching focused thread from: ${apiUrl}`);
            const response = await fetch(apiUrl);

            if (!response.ok) throw new Error(`API Error: ${response.status} ${response.statusText}`);

            const data = await response.json();
            console.log('API Response for focused thread:', data);

            if (data.status === 'success' && data.data && Array.isArray(data.data.comments)) {
                 // Format fetched comments, passing the correct PARENT level so children get level+1
                 // The parent is targetParentLevel, so children start at targetParentLevel + 1
                const formattedReplies = data.data.comments.map((c: any) => formatFetchedComment(c, targetParentLevel));

                console.log('Formatted replies for focus:', formattedReplies);

                 // Update state with fetched data
                 setFocusedThreadData(prev => prev ? {
                    ...prev,
                    replies: formattedReplies,
                    isLoading: false,
                    error: null,
                } : null); // Should ideally not be null here

                 // Reset collapse states for the newly focused replies
                 setCollapsedReplies({});

            } else {
                throw new Error(`Invalid data format: ${data.message || 'Unexpected API response'}`);
            }
        } catch (error: any) {
            console.error('Error fetching focused thread:', error);
            setFocusedThreadData(prev => prev ? { ...prev, isLoading: false, error: error.message || 'Failed to load thread.' } : null);
        }
         // No 'finally' needed to clear loading, it's part of the state object now
    }, [commentSectionId, sortKey]); // Dependencies

    // --- Event Handlers ---

    const handleVote = (targetCommentId: number, voteType: 'up' | 'down' | null) => {
        const current = votes[targetCommentId];
        onVote(targetCommentId, current === voteType ? null : voteType);
    };

    // Handles submission from ReplyForm (for main comment or replies in either view)
    const handleReplySubmit = useCallback(async (text: string, parentCommentId: number) => {
        console.log(`Submitting reply to parent ${parentCommentId}`);
        await onReplySubmit(text, parentCommentId); // Call parent function
        setReplyingTo(null); // Close the form

        // If submitted within a focused thread, refetch *that specific thread*
        if (viewMode === 'focused' && focusedThreadData && parentCommentId === focusedThreadData.parentId) {
            console.log(`Reply submitted in focused view for parent ${parentCommentId}. Refetching.`);
            // Add a delay to allow backend processing
            setTimeout(() => {
                 // Refetch using the parentId and parentLevel stored in focusedThreadData
                 fetchAndFocusThread(focusedThreadData.parentId, focusedThreadData.parentLevel);
            }, REFTECH_DELAY_MS);
        }
        // In normal view, we assume the parent component handles updates/refetching the main list if needed
        // Add optimistic UI update here if desired
    }, [onReplySubmit, setReplyingTo, viewMode, focusedThreadData, fetchAndFocusThread]); // Add fetchAndFocusThread

    const handleCancelReply = () => setReplyingTo(null);

    const handleToggleMainCollapse = () => {
        if (viewMode === 'focused') return; // Cannot collapse main in focused view

        if (activeReplyId && !isMainCollapsed) { // Collapse active reply first if present
            handleToggleReplyCollapse(activeReplyId);
            return;
        }
        const collapsing = !isMainCollapsed;
        setIsMainCollapsed(collapsing);
        if (collapsing) setActiveReplyId(null); // Clear reply nav focus
    };

    // Toggles collapse state for individual replies (works in both views)
    const handleToggleReplyCollapse = useCallback((replyId: number) => {
        const replyIdStr = replyId.toString();
        setCollapsedReplies(prev => ({
            ...prev,
            [replyIdStr]: !prev[replyIdStr],
        }));
        // If collapsing the active reply in normal view, clear focus
        if (viewMode === 'normal' && activeReplyId === replyId && !collapsedReplies[replyIdStr]) {
           setActiveReplyId(null);
        }
    }, [collapsedReplies, activeReplyId, viewMode]); // Dependency on viewMode added

    const handleBackToNormalView = () => {
        setViewMode('normal');
        setFocusedThreadData(null); // Clear focused data
        setActiveReplyId(null); // Reset reply nav
    };

    // --- Keyboard Navigation Handlers ---
    const handleNextCommentNav = useCallback(() => {
        if (onNavigateComment && typeof index === 'number' && typeof totalComments === 'number' && index < totalComments - 1) {
            onNavigateComment(index + 1);
        }
    }, [onNavigateComment, index, totalComments]);

    const handlePrevCommentNav = useCallback(() => {
        if (onNavigateComment && typeof index === 'number' && index > 0) {
            onNavigateComment(index - 1);
        }
    }, [onNavigateComment, index]);

    // Reply navigation only works in normal view
    const handleNextReplyNav = useCallback(() => {
        if (viewMode !== 'normal' || !isActive || isMainCollapsed || visibleReplyIds.length === 0) return;
        const nextIndex = (currentReplyNavIndex + 1) % visibleReplyIds.length;
        setActiveReplyId(visibleReplyIds[nextIndex]);
    }, [viewMode, isActive, isMainCollapsed, visibleReplyIds, currentReplyNavIndex]);

    const handlePrevReplyNav = useCallback(() => {
        if (viewMode !== 'normal' || !isActive || isMainCollapsed || visibleReplyIds.length === 0) return;
        const prevIndex = (currentReplyNavIndex - 1 + visibleReplyIds.length) % visibleReplyIds.length;
        setActiveReplyId(visibleReplyIds[prevIndex]);
    }, [viewMode, isActive, isMainCollapsed, visibleReplyIds, currentReplyNavIndex]);

    // Keyboard 'r' - Reply action
    const handleKeyboardReply = useCallback(() => {
        if (!isActive || isEditing) return;

        if (viewMode === 'focused' && focusedThreadData) {
            setReplyingTo(focusedThreadData.parentId); // Reply to the parent of the focused thread
        } else if (viewMode === 'normal') {
            if (activeReplyId) setReplyingTo(activeReplyId); // Reply to highlighted reply
            else setReplyingTo(baseComment.id); // Reply to main comment
        }
    }, [isActive, isEditing, viewMode, focusedThreadData, activeReplyId, baseComment.id, setReplyingTo]);

    // Keyboard 'c' or '-' - Collapse / Back action
    const handleKeyboardCollapse = useCallback(() => {
        if (!isActive) return;

        if (viewMode === 'focused') {
            handleBackToNormalView();
        } else { // Normal view
             if (activeReplyId) handleToggleReplyCollapse(activeReplyId); // Collapse active reply
             else handleToggleMainCollapse(); // Collapse main comment
        }
    }, [isActive, viewMode, activeReplyId, handleBackToNormalView, handleToggleReplyCollapse, handleToggleMainCollapse]);

    // Keyboard 'Escape' - Cancel action
    const handleKeyboardCancel = useCallback(() => {
        if (isEditing) setIsEditing(false);
        else if (replyingTo !== null) handleCancelReply();
        else if (viewMode === 'focused') handleBackToNormalView();
        else if (activeReplyId) setActiveReplyId(null); // Clear reply nav focus
    }, [isEditing, replyingTo, viewMode, activeReplyId, handleCancelReply, handleBackToNormalView]);

    // Setup keyboard shortcuts
     const { keyboardNavigationEnabled } = useKeyboardShortcuts({
        onNextComment: handleNextCommentNav,
        onPrevComment: handlePrevCommentNav,
        onNextReply: handleNextReplyNav, // Only active in normal view
        onPrevReply: handlePrevReplyNav, // Only active in normal view
        onReply: handleKeyboardReply,
        onCollapse: handleKeyboardCollapse, // Handles collapse/back
        onEdit: (isActive && isAuthor && !isEditing && viewMode === 'normal') ? () => setIsEditing(true) : undefined, // Edit only in normal view
        onCancel: handleKeyboardCancel,
        isEditing: isEditing,
        isReplying: !!replyingTo,
        isAuthor: isAuthor,
        hasReplies: (!!baseComment.replies && baseComment.replies.length > 0) || viewMode === 'focused', // Consider focused view as having replies context
        isActive: isActive,
    });

    // --- Recursive Renderer for Replies ---
    // Takes replies array and the level of their DIRECT parent
    const renderRepliesRecursive = useCallback((
        repliesToRender: CommentType[],
        directParentLevel: number
    ): React.ReactNode => {
        // console.log(`renderRepliesRecursive called for parentLevel ${directParentLevel}`, repliesToRender);
        if (!Array.isArray(repliesToRender) || repliesToRender.length === 0) {
            return null;
        }

        return (
            <div className="space-y-4 comment-reply-list">
                {repliesToRender.map((reply) => {
                     // The level of this reply should have been set during formatting
                     // Fallback just in case, but rely on reply.level
                    const currentReplyLevel = reply.level ?? (directParentLevel + 1);
                    // console.log(`Rendering Reply ID: ${reply.id}, Level: ${currentReplyLevel}`);

                    // Calculate visual indentation based on the reply's absolute level
                    const indentLevelForMargin = Math.min(currentReplyLevel, MAX_INDENT_LEVEL);
                    const marginLeftPx = indentLevelForMargin * INDENT_PIXELS_PER_LEVEL;

                    const replyIdStr = reply.id.toString();
                    const isReplyCollapsed = !!collapsedReplies[replyIdStr];
                    const currentReplyVote = votes[reply.id] ?? null;
                    // Active state only applies in normal view via keyboard nav
                    const isReplyUiActive = isActive && viewMode === 'normal' && activeReplyId === reply.id;

                    // "Continue Thread" Button Logic (Only in Normal View)
                     const actualReplyCount = reply.reply_count > 0 ? reply.reply_count : (reply.replies?.length || 0);
                     // Show button if: in normal view, current depth >= display depth, AND has replies
                    const shouldShowContinueButton = viewMode === 'normal'
                                                    && currentReplyLevel >= maxDisplayDepth
                                                    && actualReplyCount > 0;
                    // Loading/Error state for this specific button is derived from focusedThreadData if trying to focus THIS reply
                    const isTryingToFocusThis = focusedThreadData?.parentId === reply.id;
                    const isLoadingThisFocus = isTryingToFocusThis && focusedThreadData?.isLoading;
                    const errorForThisFocus = isTryingToFocusThis ? focusedThreadData?.error : null;


                    return (
                        // Apply margin for indentation
                        <div
                            key={reply.id}
                            style={{ marginLeft: `${marginLeftPx}px` }}
                            className="comment-reply-item"
                        >
                            <Reply
                                id={`reply-${reply.id}`}
                                reply={reply} // Pass the full reply object
                                replyingTo={replyingTo}
                                setReplyingTo={setReplyingTo}
                                onReplySubmit={handleReplySubmit}
                                insertFormat={insertFormat}
                                // Nested replies rendering logic
                                renderReplies={(nestedReplies) => {
                                    // Render nested replies if:
                                    // 1. This reply is not collapsed AND
                                    // 2. We are in focused view OR (in normal view AND within display depth)
                                    if (!isReplyCollapsed && (viewMode === 'focused' || (viewMode === 'normal' && currentReplyLevel < maxDisplayDepth))) {
                                         // Pass the CURRENT reply's level as the parentLevel for the next recursion
                                         // console.log(`Recursively rendering children of ${reply.id} (level ${currentReplyLevel})`);
                                         return renderRepliesRecursive(nestedReplies, currentReplyLevel);
                                    }
                                    return null;
                                }}
                                isCollapsed={isReplyCollapsed}
                                toggleCollapse={() => handleToggleReplyCollapse(reply.id)}
                                parentLevel={currentReplyLevel} // Pass this reply's level to the Reply component
                                onVote={handleVote}
                                currentVote={currentReplyVote}
                                isActive={isReplyUiActive} // Highlight based on keyboard nav in normal view
                            />

                            {/* "Continue Thread" Button - Only shown in Normal View */}
                             {shouldShowContinueButton && (
                                <div className="mt-1 ml-8 sm:ml-10"> {/* Indent relative to Reply content start */}
                                    <button
                                         // Fetch and focus on *this* reply's thread
                                         // Pass its ID and its *own* level
                                        onClick={() => fetchAndFocusThread(reply.id, currentReplyLevel)}
                                        disabled={isLoadingThisFocus} // Disable if currently loading this focus
                                        className="text-xs sm:text-sm text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1 py-1 disabled:opacity-50 disabled:cursor-wait"
                                    >
                                        {isLoadingThisFocus ? (
                                            <svg className="animate-spin h-4 w-4 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"> <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle> <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path> </svg>
                                        ) : (
                                            <svg className="w-3 h-3 sm:w-4 sm:h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor"> <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /> </svg>
                                        )}
                                        Continue thread ({actualReplyCount})
                                    </button>
                                     {/* Show error if focusing this reply failed */}
                                    {errorForThisFocus && !isLoadingThisFocus && (
                                         <span className="text-red-500 text-xs ml-2">{errorForThisFocus}</span>
                                    )}
                                </div>
                            )}

                             {/* Reply Form for THIS reply (rendered below it) */}
                             {replyingTo === reply.id && !isEditing && (
                                <div className="mt-3 reply-form-container">
                                    <ReplyForm
                                        commentId={reply.id} // Submitting reply TO this comment
                                        onSubmit={(text) => handleReplySubmit(text, reply.id)}
                                        onCancel={handleCancelReply}
                                        insertFormat={insertFormat}
                                        key={`reply-form-nested-${reply.id}`}
                                        autoFocus={true}
                                    />
                                </div>
                            )}

                        </div> // End Indentation Wrapper
                    );
                })}
            </div>
        );
    }, [
        // Dependencies for renderRepliesRecursive
        collapsedReplies, votes, replyingTo, isEditing, // State affecting rendering logic
        isActive, viewMode, activeReplyId, // State affecting UI (highlighting, buttons)
        maxDisplayDepth, // Prop affecting recursion depth in normal view
        focusedThreadData, // Prop/State affecting "Continue Thread" button status
        // Callbacks passed down or used
        setReplyingTo, handleReplySubmit, insertFormat, handleToggleReplyCollapse,
        handleVote, fetchAndFocusThread, handleCancelReply
    ]);


    // --- Main Render Output ---
    return (
        <div id={id}
          className={`comment-wrapper ${isActive && keyboardNavigationEnabled ? 'comment-active' : ''} relative`}
          role="article"
          aria-labelledby={`comment-author-${baseComment.id}`}
        >
          {/* Global styles for highlighting */}
          <style jsx global>{`
            .comment-active-highlight { background-color: rgba(59, 130, 246, 0.07); transition: background-color 0.5s ease-out; border-radius: 4px; box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.2); }
            .comment-active { ${keyboardNavigationEnabled ? `outline: 2px solid rgba(59, 130, 246, 0.4); outline-offset: 2px; border-radius: 4px;` : ''} }
            .reply-form-container { position: relative; z-index: 10; }
            /* Add some visual separation for focused view */
            .focused-thread-view { background-color: #f9fafb; /* Light gray background */ }
          `}</style>

            {/* Use AnimatePresence to animate between normal and focused views */}
            <AnimatePresence mode="wait" initial={false}>
                {viewMode === 'focused' && focusedThreadData ? (
                    // *** FOCUSED THREAD VIEW ***
                    <motion.div
                        key={`focused-${focusedThreadData.parentId}`} // Key based on the parent ID being focused
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.25, ease: "easeInOut" }}
                        className="focused-thread-view pt-3 mb-6 border border-gray-200 rounded-md shadow-sm overflow-hidden" // Added overflow hidden
                    >
                        {/* Header */}
                        <div className="flex items-center gap-2 pb-3 mb-3 border-b border-gray-200 px-3 sm:px-4">
                            <button
                                onClick={handleBackToNormalView}
                                className="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1 p-1 -ml-1 rounded hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-300"
                                aria-label="Back to all comments"
                            >
                                <svg className="w-4 h-4 transform rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                                Back
                            </button>
                            <span className="text-gray-500 text-sm font-medium">
                                Thread
                            </span>
                            {/* Loading/Error Display */}
                            <div className="ml-auto flex items-center">
                                {focusedThreadData.isLoading && (
                                    <span className="text-gray-500 text-xs sm:text-sm flex items-center gap-1">
                                        <svg className="animate-spin h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"> <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle> <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path> </svg>
                                        Loading...
                                    </span>
                                )}
                                {focusedThreadData.error && !focusedThreadData.isLoading && (
                                     <span className="text-red-500 text-xs sm:text-sm">{focusedThreadData.error}</span>
                                )}
                            </div>
                        </div>

                        {/* Render the focused replies */}
                        {/* Start rendering with the PARENT's level */}
                        <div className="px-3 sm:px-4 pb-3">
                           {renderRepliesRecursive(focusedThreadData.replies, focusedThreadData.parentLevel)}
                        </div>

                        {/* Reply form for the PARENT of the focused thread */}
                         {replyingTo === focusedThreadData.parentId && !isEditing && (
                              // No extra margin needed here, replies inside renderRepliesRecursive handle their own
                             <div className="px-3 sm:px-4 pb-3 mt-2 reply-form-container">
                                 <ReplyForm
                                     commentId={focusedThreadData.parentId}
                                     onSubmit={(text) => handleReplySubmit(text, focusedThreadData.parentId)}
                                     onCancel={handleCancelReply}
                                     insertFormat={insertFormat}
                                     key={`reply-form-focused-${focusedThreadData.parentId}`}
                                     autoFocus={true}
                                 />
                             </div>
                         )}
                    </motion.div> // End Focused View

                ) : (

                    // *** NORMAL COMMENT VIEW ***
                    <motion.div
                        key={`comment-${baseComment.id}-${sortKey || 'nosort'}`} // Key for normal view
                        initial={{ opacity: 1 }} // Can start visible
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }} // Fade out if view changes
                        transition={{ duration: 0.15 }}
                        className="normal-comment-view group border-b border-gray-100 pb-5 mb-5 last:border-0 last:mb-0"
                    >
                        {/* Main Comment Structure (Avatar, Content, Actions) */}
                         <div className="flex gap-2 sm:gap-3">
                            {/* Avatar */}
                             <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 mt-1">
                                <span className="text-gray-600 font-semibold text-xs sm:text-sm" aria-hidden="true">
                                    {baseComment.author?.split(' ').map(n => n[0]).join('').substring(0, 2) || '?'}
                                </span>
                                <span className="sr-only">Avatar for {baseComment.author}</span>
                             </div>
                            {/* Content Area */}
                            <div className="flex-1 min-w-0">
                                {/* Header */}
                                <div className="flex items-center gap-1 sm:gap-2 mb-1 flex-wrap">
                                    <span id={`comment-author-${baseComment.id}`} className="font-semibold text-gray-900 text-sm sm:text-base break-words">{baseComment.author || 'User'}</span>
                                    <span className="text-gray-400 text-xs sm:text-sm" aria-hidden="true">•</span>
                                    <time dateTime={baseComment.commented_time?.toString()} className="text-gray-500 text-xs sm:text-sm hover:text-gray-700" title={new Date(baseComment.commented_time || 0).toLocaleString()}>
                                      {displayTimestamp}
                                    </time>
                                    {/* Main Collapse Button */}
                                    <button
                                        title={isMainCollapsed ? 'Expand comment thread' : 'Collapse comment thread'}
                                        className="ml-auto text-gray-400 hover:text-gray-600 rounded p-1 hover:bg-gray-100 focus:outline-none focus:ring-1 focus:ring-gray-300"
                                        onClick={handleToggleMainCollapse}
                                        aria-expanded={!isMainCollapsed}
                                        aria-controls={`comment-content-${baseComment.id}`}
                                    >
                                        {/* Icons */}
                                        {isMainCollapsed ? <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z" clipRule="evenodd" /></svg> : <svg className="w-4 h-4" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z" clipRule="evenodd" /></svg>}
                                        <span className="sr-only">{isMainCollapsed ? 'Expand' : 'Collapse'}</span>
                                    </button>
                                </div>

                                {/* Collapsable Content Area */}
                                <motion.div
                                    id={`comment-content-${baseComment.id}`}
                                    initial={false} // Don't animate initial render
                                    animate={{ height: isMainCollapsed ? 0 : 'auto', opacity: isMainCollapsed ? 0 : 1, marginTop: isMainCollapsed ? 0 : '4px' }}
                                    transition={{ duration: 0.2, ease: "easeOut" }}
                                    className="overflow-hidden"
                                >
                                    {/* Content / Edit Form */}
                                    {isEditing ? (
                                        <div className="my-2 p-2 border rounded bg-gray-50">Edit form placeholder...</div>
                                    ) : (
                                        <p className="text-gray-800 mb-3 whitespace-pre-wrap text-sm sm:text-base break-words">{baseComment.content}</p>
                                    )}

                                    {/* Actions (Vote, Reply, etc.) */}
                                    {!isEditing && (
                                        <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm">
                                            {/* Voting */}
                                            <div className="flex items-center gap-0">
                                                <button onClick={() => handleVote(baseComment.id, 'up')} className={`p-1 hover:bg-gray-100 rounded ${currentMainVote === 'up' ? 'text-orange-500' : 'text-gray-400 hover:text-gray-600'} focus:outline-none focus:ring-1 focus:ring-gray-300`} aria-pressed={currentMainVote === 'up'} aria-label={`Upvote comment by ${baseComment.author}`}><svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4l8 8h-6v8h-4v-8H4l8-8z"/></svg></button>
                                                <span className={`font-medium text-sm w-6 text-center tabular-nums ${currentMainVote === 'up' ? 'text-orange-500' : currentMainVote === 'down' ? 'text-blue-500' : 'text-gray-600'}`} aria-label={`${baseComment.upvotes || 0} upvotes`}>{baseComment.upvotes || 0}</span>
                                                <button onClick={() => handleVote(baseComment.id, 'down')} className={`p-1 hover:bg-gray-100 rounded ${currentMainVote === 'down' ? 'text-blue-500' : 'text-gray-400 hover:text-gray-600'} focus:outline-none focus:ring-1 focus:ring-gray-300`} aria-pressed={currentMainVote === 'down'} aria-label={`Downvote comment by ${baseComment.author}`}><svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20l-8-8h6V4h4v8h6l-8 8z"/></svg></button>
                                            </div>
                                            {/* Reply Button */}
                                            <button onClick={() => setReplyingTo(baseComment.id)} className="text-gray-500 hover:text-blue-600 transition-colors font-medium hover:underline focus:outline-none focus:ring-1 focus:ring-blue-300 rounded px-1">Reply</button>
                                            {/* Share Button */}
                                            <button className="text-gray-500 hover:text-blue-600 transition-colors font-medium hover:underline focus:outline-none focus:ring-1 focus:ring-blue-300 rounded px-1">Share</button>
                                            {/* Edit Button */}
                                            {isAuthor && <button onClick={() => setIsEditing(true)} className="text-gray-500 hover:text-blue-600 transition-colors font-medium hover:underline focus:outline-none focus:ring-1 focus:ring-blue-300 rounded px-1">Edit</button>}
                                        </div>
                                    )}

                                     {/* Initial Replies Rendering (Normal View) */}
                                     {/* Check replies exist AND main comment isn't collapsed */}
                                     {!isMainCollapsed && baseComment.replies && baseComment.replies.length > 0 && (
                                         <div className="mt-4">
                                             {/* Start rendering replies with parentLevel 0 (relative to this main comment) */}
                                             {renderRepliesRecursive(baseComment.replies, 0)}
                                         </div>
                                     )}

                                    {/* Reply Form for the main comment (Normal View) */}
                                     {replyingTo === baseComment.id && !isEditing && (
                                         <div className="mt-3 reply-form-container">
                                            <ReplyForm
                                                commentId={baseComment.id}
                                                onSubmit={(text) => handleReplySubmit(text, baseComment.id)}
                                                onCancel={handleCancelReply}
                                                insertFormat={insertFormat}
                                                key={`reply-form-main-${baseComment.id}`}
                                                autoFocus={true}
                                            />
                                        </div>
                                    )}

                                </motion.div> {/* End Collapsable Content */}
                            </div> {/* End flex-1 */}
                        </div> {/* End Main Flex Container */}
                    </motion.div> // End Normal View
                )}
            </AnimatePresence>
        </div> // End Wrapper
    );
};