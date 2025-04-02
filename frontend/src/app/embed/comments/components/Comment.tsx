import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect, useMemo } from 'react';
import { Comment as CommentType } from '../types';
import { CommentActions } from './CommentActions';
import { Reply } from './Reply';
import { ReplyForm } from './ReplyForm';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';

interface CommentProps {
    comment: CommentType;
    replyingTo: number | null;
    setReplyingTo: (id: number | null) => void;
    onReplySubmit: (text: string, isReply: boolean) => void;
    insertFormat: (format: string, isReply?: boolean) => void;
    timestamp: string;
    onVote: (commentId: number, voteType: 'up' | 'down' | null) => void; 
    currentVote?: 'up' | 'down' | null;
    votes?: Record<number, 'up' | 'down' | null>;
    isAuthor?: boolean;
    index?: number;
    totalComments?: number; 
    onNavigateComment?: (index: number) => void;
    id: string;
    isActive?: boolean;
    commentSectionId: string
    sortKey?: string; // Add this prop to identify the current sort method
}

export const Comment = ({ 
    comment, 
    replyingTo,
    setReplyingTo,
    onReplySubmit,
    insertFormat,
    timestamp,
    onVote,
    currentVote = null,
    votes = {},
    isAuthor = false,
    index,
    totalComments,
    onNavigateComment,
    id,
    isActive = false,
    commentSectionId,
    sortKey,
}: CommentProps) => {
    const [activeReply, setActiveReply] = useState<CommentType | null>(null);
    const [currentReplyIndex, setCurrentReplyIndex] = useState<number>(-1);
    const [navigatingReplies, setNavigatingReplies] = useState<boolean>(false);
    const [isExiting, setIsExiting] = useState(false);
    const [isKeyboardNavigating, setIsKeyboardNavigating] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isEditing, setIsEditing] = useState(false); // Add this state
    const [collapsedReplies, setCollapsedReplies] = useState<Record<string | number, boolean>>({});
    const [focusedThread, setFocusedThread] = useState<{
        replies: CommentType[],
        parentId: number,
        level: number
    } | null>(null);
    
    const allVisibleReplies = useMemo(() => {
        const flattenReplies = (replies: CommentType[]): CommentType[] => {
            return replies.reduce((acc: CommentType[], reply) => {
                if (collapsedReplies[reply.id]) {
                    return [...acc, reply]; // Only include the collapsed reply itself
                }
                return [...acc, reply, ...flattenReplies(reply.replies)];
            }, []);
        };
        
        return flattenReplies(comment.replies);
    }, [comment.replies, collapsedReplies]);
    
    // Handle reply navigation
    const handleNextReply = () => {
        if (!allVisibleReplies.length) return;
        
        setNavigatingReplies(true);
        
        if (currentReplyIndex < allVisibleReplies.length - 1) {
            const nextIndex = currentReplyIndex + 1;
            setCurrentReplyIndex(nextIndex);
            setActiveReply(allVisibleReplies[nextIndex]);
        } else {
            // Loop back to the first reply
            setCurrentReplyIndex(0);
            setActiveReply(allVisibleReplies[0]);
        }
        
        setTimeout(() => setNavigatingReplies(false), 2000);
    };
    
    const handlePrevReply = () => {
        if (!allVisibleReplies.length) return;
        
        setNavigatingReplies(true);
        
        if (currentReplyIndex > 0) {
            const prevIndex = currentReplyIndex - 1;
            setCurrentReplyIndex(prevIndex);
            setActiveReply(allVisibleReplies[prevIndex]);
        } else {
            // Loop to the last reply
            const lastIndex = allVisibleReplies.length - 1;
            setCurrentReplyIndex(lastIndex);
            setActiveReply(allVisibleReplies[lastIndex]);
        }
        
        setTimeout(() => setNavigatingReplies(false), 2000);
    };

    const handleReplyAction = () => {
        if (activeReply) {
            setReplyingTo(activeReply.id);
        } else if (isActive) {
            setReplyingTo(comment.id);
        }
    };
    
    const handleCollapseAction = () => {
        if (activeReply) {
            toggleReplyCollapse(activeReply.id);
        } else if (isActive) {
            setIsCollapsed(!isCollapsed);
        }
    };
    
    const handleCancelAction = () => {
        if (isEditing) {
            setIsEditing(false);
        }
        if (replyingTo === comment.id || (activeReply && replyingTo === activeReply.id)) {
            setReplyingTo(null);
        }
    };
    
    // Scroll active reply into view
    useEffect(() => {
        if (navigatingReplies && currentReplyIndex >= 0) {
            const activeReply = allVisibleReplies[currentReplyIndex];
            if (activeReply) {
                const replyElement = document.getElementById(`reply-${activeReply.id}`);
                if (replyElement) {
                    replyElement.scrollIntoView({ 
                        behavior: 'smooth', 
                        block: 'center'
                    });
                }
            }
        }
    }, [currentReplyIndex, navigatingReplies, allVisibleReplies]);

    

    const handleNextComment = () => {
        if (typeof index === 'number' && typeof totalComments === 'number' && onNavigateComment) {
            if (index < totalComments - 1) {
                // Set keyboard navigating immediately for better feedback
                setIsKeyboardNavigating(false); // Reset first to ensure animation triggers again
                
                // Small delay to ensure the state change registers
                setTimeout(() => {
                    setIsKeyboardNavigating(true);
                    onNavigateComment(index + 1);
                    
                    // Auto-reset after animation completes
                    setTimeout(() => setIsKeyboardNavigating(false), 2000);
                }, 10);
            }
        }
    };
    
    const handlePrevComment = () => {
        if (typeof index === 'number' && onNavigateComment) {
            if (index > 0) {
                // Set keyboard navigating immediately for better feedback
                setIsKeyboardNavigating(false); // Reset first to ensure animation triggers again
                
                // Small delay to ensure the state change registers
                setTimeout(() => {
                    setIsKeyboardNavigating(true);
                    onNavigateComment(index - 1);
                    
                    // Auto-reset after animation completes
                    setTimeout(() => setIsKeyboardNavigating(false), 2000);
                }, 10);
            }
        }
    };

    useEffect(() => {
        // When a comment becomes active through keyboard navigation, scroll it into view
        if (isActive && isKeyboardNavigating) {
            const element = document.getElementById(id);
            if (element) {
                element.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'center'  // Centers the element in the viewport
                });
            }
        }
    }, [isActive, isKeyboardNavigating, id]);

    useEffect(() => {
        if (!isActive) {
            setActiveReply(null);
            setCurrentReplyIndex(-1);
        }
    }, [isActive]);
    
    // Initialize with first reply when comment becomes active
    useEffect(() => {
        if (isActive && allVisibleReplies.length > 0 && currentReplyIndex === -1) {
            setCurrentReplyIndex(0);
            setActiveReply(allVisibleReplies[0]);
        }
    }, [isActive, allVisibleReplies, currentReplyIndex]);

    // Add this to handle escape key properly
    const handleCancel = () => {
        if (isEditing) {
            setIsEditing(false);
        }
        if (replyingTo === comment.id) {
            setReplyingTo(null);
        }
    };

    useKeyboardShortcuts({
        onReply: isActive ? handleReplyAction : undefined,
        onCollapse: isActive ? handleCollapseAction : undefined,
        onCancel: handleCancelAction,
        
        onEdit: isActive && isAuthor ? () => setIsEditing(true) : undefined,
        onNextComment: handleNextComment,
        onPrevComment: handlePrevComment,
        isEditing,
        isReplying: !!(replyingTo === comment.id || (activeReply && replyingTo === activeReply.id)),
        isAuthor,
        onNextReply: isActive ? handleNextReply : undefined,
        onPrevReply: isActive ? handlePrevReply : undefined,
        hasReplies: comment.replies.length > 0,
    });

    const handleVote = (voteType: 'up' | 'down') => {
        // If clicking the same vote type, treat as removing the vote
        if (currentVote === voteType) {
            onVote(comment.id, null);
        } else {
            onVote(comment.id, voteType);
        }
    };

    console.log(timestamp);
    console.log(comment.commented_time);
    
    const handleBackToComments = () => {
        setIsExiting(true);
        
        setTimeout(() => {
            setFocusedThread(null);
            setIsExiting(false);
        }, 50);
    };

    const toggleReplyCollapse = (replyId: number) => {
        setCollapsedReplies(prev => ({
            ...prev,
            [replyId]: !prev[replyId]
        }));
    };

    useEffect(() => {
        if (focusedThread && comment.replies) {
            const findRepliesForThread = (replies: CommentType[]): CommentType[] => {
                for (const reply of replies) {
                    if (reply.id === focusedThread.parentId) {
                        return reply.replies;
                    }
                    const found = findRepliesForThread(reply.replies);
                    if (found.length) return found;
                }
                return [];
            };
    
            const updatedReplies = findRepliesForThread(comment.replies);
            // Only update if replies actually changed
            if (updatedReplies.length && 
                JSON.stringify(updatedReplies) !== JSON.stringify(focusedThread.replies)) {
                setFocusedThread(prev => ({
                    ...prev!,
                    replies: updatedReplies
                }));
            }
        }
    }, [comment.replies]);


    // Helper function to format timestamp based on time difference
    function formatTimestamp(unixTimestamp: number) {
        console.log("Format Timestamp was ran.");
        const now: Date = new Date(); // Ensure 'now' is a Date object
        const commentDate: Date = new Date(unixTimestamp * 1000); // Convert Unix timestamp to Date
        console.log(commentDate);
        const diffInSeconds: number = Math.floor((now.getTime() - commentDate.getTime()) / 1000); // Use getTime() to ensure numeric operations
    
        if (diffInSeconds < 60) {
            return "Just now";
        } else if (diffInSeconds < 3600) {
            const minutes = Math.floor(diffInSeconds / 60);
            return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
        } else if (diffInSeconds < 86400) {
            const hours = Math.floor(diffInSeconds / 3600);
            return `${hours} hour${hours > 1 ? 's' : ''} ago`;
        } else if (diffInSeconds < 604800) {
            const days = Math.floor(diffInSeconds / 86400);
            return `${days} day${days > 1 ? 's' : ''} ago`;
        } else if (diffInSeconds < 2592000) {
            const weeks = Math.floor(diffInSeconds / 604800);
            return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
        } else {
            const months = Math.floor(diffInSeconds / 2592000);
            return `${months} month${months > 1 ? 's' : ''} ago`;
        }
    }

    function buildCommentTree(comments: CommentType[]): CommentType[] {
        const map = new Map<number, CommentType>();
    
        // Random names for the author (for example purposes)
        const randomNames = ["John Doe", "Jane Smith", "Bob Johnson", "Alice Brown", "Charlie White"];
    
        // Initialize map with comment IDs
        comments.forEach(comment => {
            // Assign a random author name
            const randomAuthor = randomNames[Math.floor(Math.random() * randomNames.length)];
    
            // Convert commented_time to Unix timestamp (milliseconds)
            const unixTimestamp = String(Math.floor(Date.parse(comment.commented_time) / 1000)); // Convert to seconds
    
            const timestamp = formatTimestamp(Number(unixTimestamp));

            // Initialize each comment with the necessary properties
            map.set(comment.id, { 
                ...comment, 
                author: randomAuthor,
                commented_time: unixTimestamp,
                replies: [],
                timestamp: timestamp,
            });
        });
    
        const result: CommentType[] = [];
    
        comments.forEach(comment => {
            console.log('Processing comment:', comment); // Debugging line
            if (comment.parent_comment_id !== null && comment.parent_comment_id !== undefined) {
                const parent = map.get(comment.parent_comment_id);
                if (parent) {
                    console.log('Adding to parent replies:', parent); // Debugging line
                    parent.replies.push(map.get(comment.id) as CommentType);
                } else {
                    console.log('Parent not found, treating as top-level comment:', comment); // Debugging line
                    result.push(map.get(comment.id) as CommentType);
                }
            } else {
                // This is a top-level comment (no parent)
                console.log('Adding top-level comment:', comment); // Debugging line
                result.push(map.get(comment.id) as CommentType);
            }
        });
    
        console.log('Final comment tree:', result); // Debugging line
        return result;
    }    
    

    // This function is responsible for fetching comments under threads.
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
    const fetchMoreReplies = async (parentId: number) => {
        const response = await fetch(`${backendUrl}/api/comments/get_comments?comment_section_id=${encodeURIComponent(commentSectionId)}&parent_comment_id=${parentId}&sort=${sortKey}`);
        const data = await response.json();
        
        let formatted_replies = buildCommentTree(data.data.comments);
        
        // Find any locally added replies that might not be in the API response yet
        if (comment.replies) {
            const findLocalRepliesForParent = (replies: CommentType[], targetParentId: number): CommentType[] => {
                // Check direct replies to this parent
                let localReplies: CommentType[] = [];
                
                for (const reply of replies) {
                    // If this reply is a direct child of the target parent
                    if (reply.parent_comment_id === targetParentId) {
                        // Check if this reply already exists in formatted_replies
                        const alreadyExists = formatted_replies.some(r => r.id === reply.id);
                        if (!alreadyExists) {
                            localReplies.push(reply);
                        }
                    }
                    
                    // Also check replies of this reply in case they're nested
                    const nestedLocalReplies = findLocalRepliesForParent(reply.replies, targetParentId);
                    localReplies = [...localReplies, ...nestedLocalReplies];
                }
                
                return localReplies;
            };
            
            // Find local replies for this parent
            const localReplies = findLocalRepliesForParent(comment.replies, parentId);
            
            // Merge with the formatted_replies from the API
            if (localReplies.length > 0) {
                formatted_replies = [...formatted_replies, ...localReplies];
                
                // Sort replies by timestamp to ensure proper order
                formatted_replies.sort((a, b) => {
                    // If using sortKey, respect the sort order
                    if (sortKey === 'newest') {
                        return Number(b.commented_time) - Number(a.commented_time);
                    } else {
                        return Number(a.commented_time) - Number(b.commented_time);
                    }
                });
            }
        }
        
        console.log(formatted_replies);
        if (data.status === 'success') {
            setFocusedThread({
                replies: formatted_replies,
                parentId: parentId,
                level: 0
            });
        } else {
            console.error('Failed to fetch replies:', data.message);
        }
    };

    
    const renderReplies = (replies: CommentType[], parentLevel: number = 0, maxDisplayDepth: number = 2) => {
        return (
            <div className="space-y-4" style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
                {replies.map((reply, index) => {
                    const isReplyCollapsed = collapsedReplies[reply.id];
                    const isReplyActive = navigatingReplies && 
                        currentReplyIndex >= 0 && 
                        allVisibleReplies[currentReplyIndex]?.id === reply.id;
                    
                    // Count actual replies to determine if we should show the "Continue thread" button
                    const actualReplyCount = reply.reply_count || reply.replies.length;
                    
                    // Increment parentLevel for nested replies
                    const isLastReplyAtMaxDepth = parentLevel + 1 >= maxDisplayDepth && actualReplyCount > 0;
                    
                    // Only show "Continue thread" button if we're not in a focused thread
                    // and if this reply is at the max display depth
                    const shouldShowContinueThread = !focusedThread && isLastReplyAtMaxDepth;
        
                    return (
                        <div key={reply.id} style={{ width: '100%', boxSizing: 'border-box' }}>
                            <Reply 
                                id={`reply-${reply.id}`}
                                reply={reply}
                                replyingTo={replyingTo}
                                setReplyingTo={setReplyingTo}
                                onReplySubmit={(text) => {
                                    // Pass the current reply as parent context when submitting from thread view
                                    onReplySubmit(text, true);
                                    
                                    // If in focused thread, we need to update the focused thread state
                                    if (focusedThread) {
                                        // Force a refresh of the focused thread data
                                        setTimeout(() => {
                                            fetchMoreReplies(focusedThread.parentId);
                                        }, 100);
                                    }
                                }}
                                insertFormat={insertFormat}
                                renderReplies={(nestedReplies) => {
                                    // Only render nested replies if:
                                    // 1. We're in a focused thread view, OR
                                    // 2. We haven't reached max display depth yet
                                    if (focusedThread || parentLevel + 1 < maxDisplayDepth) {
                                        return renderReplies(nestedReplies, parentLevel + 1, maxDisplayDepth);
                                    }
                                    // Otherwise return null (don't render)
                                    return null;
                                }}
                                isCollapsed={isReplyCollapsed}
                                toggleCollapse={() => toggleReplyCollapse(reply.id)}
                                parentLevel={parentLevel}
                                onVote={onVote}
                                currentVote={votes[reply.id]}
                                isActive={isReplyActive}
                                isNavigating={navigatingReplies}
                            />
                            {shouldShowContinueThread && (
                                <div className="border-l-2 border-gray-100 pl-2 sm:pl-3">
                                    <button 
                                        onClick={() => fetchMoreReplies(reply.id)}
                                        className="text-sm text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1 py-1"
                                    >
                                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                        </svg>
                                        Continue this thread ({actualReplyCount} more {actualReplyCount === 1 ? 'reply' : 'replies'})
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        );
    };
    
    
    return (
        <AnimatePresence mode="wait">
            {focusedThread ? (
                <motion.div
                    id={id}
                    className={`${isActive && isKeyboardNavigating ? 'comment-active' : ''}`}
                    key="focused-thread"
                    initial={{ opacity: 0, x: 50 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -50 }}
                    transition={{ 
                        duration: 0.15,  // Use a simple duration-based transition that's faster
                        ease: "easeOut" // Use easeOut for quicker exit
                    }}

                >
                    <motion.div 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.15 }}
                        className="flex items-center gap-2 pb-2 border-b border-gray-200"
                    >
                        <button 
                            onClick={handleBackToComments}
                            className="text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1"
                        >
                            <svg className="w-4 h-4 transform rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                            Back to all comments
                        </button>
                        <span className="text-gray-500 text-sm">
                            Viewing a single thread
                        </span>
                    </motion.div>
                    
                    <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.15 }}
>
    {renderReplies(focusedThread.replies, focusedThread.level, 10)}
    
    {/* Add a special case for replying to the parent comment of the focused thread */}
    {replyingTo === focusedThread.parentId && (
        <ReplyForm
            commentId={focusedThread.parentId}
            onSubmit={(text) => {
                onReplySubmit(text, true);
                // Refresh the focused thread after a short delay
                setTimeout(() => {
                    fetchMoreReplies(focusedThread.parentId);
                }, 100);
            }}
            onCancel={() => setReplyingTo(null)}
            insertFormat={insertFormat}
        />
    )}
</motion.div>
                </motion.div>
            ) : (
                <motion.div
                    id={id}
                    key="normal-comment"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className={`group border-b border-gray-100 pb-6 last:border-0 ${
                        isActive && isKeyboardNavigating ? 'comment-active' : ''
                    }`}
                >
                    <div className="flex gap-2 sm:gap-3">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                            <span className="text-gray-600 font-semibold text-sm sm:text-base">
                                {comment.author.split(' ').map(n => n[0]).join('')}
                            </span>
                        </div>
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1 sm:gap-2 mb-1 flex-wrap">
                                <span className="font-semibold text-gray-900 text-sm sm:text-base">{comment.author}</span>
                                <span className="text-gray-400 text-xs sm:text-sm">•</span>
                                <span className="text-gray-500 text-xs sm:text-sm">{timestamp}</span>
                                <button 
                                    className="ml-2 text-gray-400 hover:text-gray-600 rounded px-1.5 py-0.5 hover:bg-gray-100"
                                    onClick={() => setIsCollapsed(!isCollapsed)}
                                >
                                    {isCollapsed ? (
                                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v12M6 12h12" />
                                        </svg>
                                    ) : (
                                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 12h12" />
                                        </svg>
                                    )}
                                </button>
                            </div>

                            <motion.div
                                initial={false}
                                animate={{ 
                                    height: isCollapsed ? 0 : 'auto',
                                    opacity: isCollapsed ? 0 : 1
                                }}
                                className="overflow-hidden"
                            >
                                <p className="text-gray-800 mb-3 whitespace-pre-wrap">{comment.content}</p>
                                <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
                                <div className="flex items-center gap-0.5">
                                    <button 
                                        onClick={() => handleVote('up')}
                                        className={`p-1 hover:bg-gray-100 rounded ${
                                            currentVote === 'up' ? 'text-orange-500' : 'text-gray-400 hover:text-gray-600'
                                        }`}
                                        aria-label="Upvote"
                                    >
                                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                            <path 
                                                strokeLinecap="round" 
                                                strokeLinejoin="round" 
                                                strokeWidth={2} 
                                                d="M5 15l7-7 7 7"
                                            />
                                        </svg>
                                    </button>
                                    <span className={`font-medium text-sm ${
                                        currentVote === 'up' 
                                            ? 'text-orange-500' 
                                            : currentVote === 'down'
                                                ? 'text-blue-500'
                                                : 'text-gray-600'
                                    }`}>
                                        {comment.upvotes}
                                    </span>
                                    <button 
                                        onClick={() => handleVote('down')}
                                        className={`p-1 hover:bg-gray-100 rounded ${
                                            currentVote === 'down' ? 'text-blue-500' : 'text-gray-400 hover:text-gray-600'
                                        }`}
                                        aria-label="Downvote"
                                    >
                                        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                            <path 
                                                strokeLinecap="round" 
                                                strokeLinejoin="round" 
                                                strokeWidth={2} 
                                                d="M19 9l-7 7-7-7"
                                            />
                                        </svg>
                                    </button>
                                </div>
                                    <button 
                                        className="text-gray-500 hover:text-blue-500 transition-colors font-medium"
                                        onClick={() => setReplyingTo(comment.id)}
                                    >
                                        Reply
                                    </button>
                                    <button className="text-gray-500 hover:text-blue-500 transition-colors font-medium">
                                        Share
                                    </button>
                                </div>

                                {/* Replies section */}
                                {comment.replies.length > 0 && (
                                    <div className="mt-4 space-y-4 pl-1 sm:pl-2">
                                        {renderReplies(comment.replies, 0)}
                                    </div>
                                )}

                                {/* Reply form */}
                                {replyingTo === comment.id && (
                                    <ReplyForm
                                        commentId={comment.id}
                                        onSubmit={(text) => onReplySubmit(text, true)}
                                        onCancel={() => setReplyingTo(null)}
                                        insertFormat={insertFormat}
                                    />
                                )}
                            </motion.div>
                        </div>
                        <CommentActions commentId={comment.id} />
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};