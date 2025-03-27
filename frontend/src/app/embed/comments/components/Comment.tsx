import { motion } from 'framer-motion';
import { useState } from 'react';
import { Comment as CommentType } from '../types';
import { CommentActions } from './CommentActions';
import { Reply } from './Reply';
import { ReplyForm } from './ReplyForm';

interface CommentProps {
    comment: CommentType;
    replyingTo: number | null;
    setReplyingTo: (id: number | null) => void;
    onReplySubmit: (text: string, isReply: boolean) => void;
    insertFormat: (format: string, isReply?: boolean) => void;
}

export const Comment = ({ 
    comment, 
    replyingTo,
    setReplyingTo,
    onReplySubmit,
    insertFormat
}: CommentProps) => {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [collapsedReplies, setCollapsedReplies] = useState<Record<string | number, boolean>>({});
    
    const toggleReplyCollapse = (replyId: number) => {
        setCollapsedReplies(prev => ({
            ...prev,
            [replyId]: !prev[replyId]
        }));
    };
    
    const renderReplies = (replies: CommentType[], parentLevel: number = 0, maxDisplayDepth: number = 3) => {
        // If we've reached our max display depth, show a "Continue thread" button
        if (parentLevel >= maxDisplayDepth && replies.length > 0) {
            // Get parent ID to identify this thread
            const threadParentId = replies[0]?.parentId || 0;
            const isThreadExpanded = collapsedReplies[`thread_${threadParentId}`] === true;
            
            if (isThreadExpanded) {
                // Show replies when the thread is expanded
                return (
                    <div className="space-y-4">
                        {replies.map(reply => (
                            <Reply 
                                key={reply.id}
                                reply={reply}
                                replyingTo={replyingTo}
                                setReplyingTo={setReplyingTo}
                                onReplySubmit={onReplySubmit}
                                insertFormat={insertFormat}
                                renderReplies={renderReplies}
                                isCollapsed={collapsedReplies[reply.id]}
                                toggleCollapse={() => toggleReplyCollapse(reply.id)}
                                parentLevel={parentLevel}
                            />
                        ))}
                        <div className="pl-2 sm:pl-3">
                            <button 
                                onClick={() => setCollapsedReplies(prev => ({
                                    ...prev,
                                    [`thread_${threadParentId}`]: false
                                }))}
                                className="text-sm text-blue-500 hover:text-blue-600 font-medium flex items-center gap-1 py-1"
                            >
                                <svg className="w-4 h-4 transform rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                                Collapse thread
                            </button>
                        </div>
                    </div>
                );
            }
            
            return (
                <div className="space-y-4">
                    <div className="border-l-2 border-gray-100 pl-2 sm:pl-3">
                        <button 
                            onClick={() => setCollapsedReplies(prev => ({
                                ...prev,
                                [`thread_${threadParentId}`]: true
                            }))}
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
                        />
                    );
                })}
            </div>
        );
    };
    
    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="group border-b border-gray-100 pb-6 last:border-0"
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
                        <span className="text-gray-500 text-xs sm:text-sm">{comment.timestamp}</span>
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
                            <button className="flex items-center gap-1 sm:gap-2 text-gray-500 hover:text-blue-500 transition-colors">
                                <span>👍</span> 
                                <span className="font-medium">{comment.likes}</span>
                            </button>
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
    );
};