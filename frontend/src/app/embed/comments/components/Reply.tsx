import { Comment } from '../types';
import { ReplyForm } from './ReplyForm';
import { useState } from 'react';
import { motion } from 'framer-motion';

interface ReplyProps {
    reply: Comment;
    replyingTo: number | null;
    setReplyingTo: (id: number | null) => void;
    onReplySubmit: (text: string, isReply: boolean) => void;
    insertFormat: (format: string, isReply?: boolean) => void;
    renderReplies?: (replies: Comment[], parentLevel: number) => React.ReactNode;
    isCollapsed: boolean;
    toggleCollapse: () => void;
    parentLevel: number;  
    onVote: (commentId: number, voteType: 'up' | 'down' | null) => void;
    currentVote?: 'up' | 'down' | null;
    // Add new props for keyboard navigation
    id?: string;
    isActive?: boolean;
    isNavigating?: boolean;
}

export const Reply = ({ 
    reply, 
    replyingTo, 
    setReplyingTo, 
    onReplySubmit, 
    insertFormat,
    renderReplies, 
    isCollapsed,
    toggleCollapse,
    parentLevel,
    onVote,
    currentVote = null,
    // Add new props with default values
    id,
    isActive = false,
    isNavigating = false
}: ReplyProps) => {
    const handleVote = (voteType: 'up' | 'down') => {
        if (currentVote === voteType) {
            onVote(reply.id, null);
        } else {
            onVote(reply.id, voteType);
        }
    };

    // Combine the class names with the active highlighting class
    const containerClassName = `border-l-2 border-gray-100 pl-4 relative group ${
        isActive && isNavigating ? 'comment-active' : ''
    }`;

    return (
        <div id={id} className={containerClassName}>
            <div 
                className="absolute left-0 top-0 w-2 h-full cursor-pointer hover:bg-gray-200 transition-colors"
                onClick={toggleCollapse}
            />
            
            <div className="flex gap-2 sm:gap-3">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                    <span className="text-gray-600 font-semibold text-sm sm:text-base">
                        {reply.author.split(' ').map(n => n[0]).join('')}
                    </span>
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 sm:gap-2 mb-1">
                        <span className="font-semibold text-gray-900 text-sm sm:text-base">{reply.author}</span>
                        <span className="text-gray-400 text-xs sm:text-sm">•</span>
                        <span className="text-gray-500 text-xs sm:text-sm">{reply.timestamp}</span>
                        <button 
                            className="ml-2 text-gray-400 hover:text-gray-600 rounded px-1.5 py-0.5 hover:bg-gray-100"
                            onClick={toggleCollapse}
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
                        <p className="text-gray-800 mb-3 whitespace-pre-wrap">{reply.content}</p>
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
                        {reply.upvotes}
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
                                onClick={() => setReplyingTo(reply.id)}
                            >
                                Reply
                            </button>
                            <button className="text-gray-500 hover:text-blue-500 transition-colors font-medium">
                                Share
                            </button>
                        </div>

                        {replyingTo === reply.id && (
                            <ReplyForm
                                commentId={reply.id}
                                onSubmit={(text) => onReplySubmit(text, true)}
                                onCancel={() => setReplyingTo(null)}
                                insertFormat={insertFormat}
                            />
                        )}

                        {reply.replies && reply.replies.length > 0 && renderReplies && (
                            <div className="mt-4 space-y-4 pl-2 sm:pl-4">
                                {renderReplies(reply.replies, (reply.level || 0) + 1)}
                            </div>
                        )}
                    </motion.div>
                </div>
            </div>
        </div>
    );
};