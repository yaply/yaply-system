import { motion, AnimatePresence } from 'framer-motion';
import { useState, useEffect } from 'react';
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
}: CommentProps) => {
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
        onReply: isActive ? () => setReplyingTo(comment.id) : undefined,
        onEdit: isActive && isAuthor ? () => setIsEditing(true) : undefined,
        onCollapse: isActive ? () => setIsCollapsed(!isCollapsed) : undefined,
        onCancel: handleCancel,
        onNextComment: handleNextComment,
        onPrevComment: handlePrevComment,
        isEditing,
        isReplying: replyingTo === comment.id,
        isAuthor,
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
    
    const renderReplies = (replies: CommentType[], parentLevel: number = 0, maxDisplayDepth: number = 3) => {
        // If we've reached our max display depth and not in focused thread view
        if (parentLevel >= maxDisplayDepth && replies.length > 0 && !focusedThread) {
            return (
                <div className="space-y-4">
                    <div className="border-l-2 border-gray-100 pl-2 sm:pl-3">
                        <button 
                            onClick={() => setFocusedThread({
                                replies,
                                parentId: replies[0]?.parent_comment_id || 0,
                                level: parentLevel
                            })}
                            className="text-sm text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1 py-1"
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                            Continue this thread ({replies.length} more {replies.length === 1 ? 'reply' : 'replies'})
                        </button>
                    </div>
                </div>
            );
        }
        
        console.log("This is the reply timestamp: ");
        console.log(timestamp);

        return (
            <div className="space-y-4">
                {replies.map(reply => {
                    const isReplyCollapsed = collapsedReplies[reply.id];
                    
                    return (
                        <Reply 
                            key={reply.id}
                            reply={reply}
                            replyingTo={replyingTo}
                            setReplyingTo={setReplyingTo}
                            onReplySubmit={onReplySubmit}
                            insertFormat={insertFormat}
                            renderReplies={renderReplies}
                            isCollapsed={isReplyCollapsed}
                            toggleCollapse={() => toggleReplyCollapse(reply.id)}
                            parentLevel={parentLevel}
                            onVote={onVote}
                            currentVote={votes[reply.id]}
                        />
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