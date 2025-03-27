import { Comment } from '../types';
import { ReplyForm } from './ReplyForm';

interface ReplyProps {
    reply: Comment;
    replyingTo: number | null;
    setReplyingTo: (id: number | null) => void;
    onReplySubmit: (text: string, isReply: boolean) => void;
    insertFormat: (format: string, isReply?: boolean) => void;
    renderReplies?: (replies: Comment[], parentLevel: number) => React.ReactNode;
    isCollapsed?: boolean;
    toggleCollapse: () => void;
    parentLevel: number;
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
    parentLevel = 0
}: ReplyProps) => {
    // Use different border colors for different nesting levels (like Reddit)
    const borderColors = [
        'border-gray-300',
        'border-blue-300',
        'border-green-300',
        'border-purple-300',
        'border-red-300',
    ];
    
    const borderColor = borderColors[parentLevel % borderColors.length];
    
    return (
        <div key={reply.id} className={`border-l-2 ${borderColor} pl-2 sm:pl-3`}>
            <div className="flex items-start gap-1 mb-1">
                <button 
                    onClick={toggleCollapse}
                    className="pt-1 text-gray-400 hover:text-gray-600 focus:outline-none"
                    aria-label={isCollapsed ? "Expand reply" : "Collapse reply"}
                >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <path 
                            strokeLinecap="round" 
                            strokeLinejoin="round" 
                            strokeWidth={2} 
                            d={isCollapsed ? "M12 6v12M6 12h12" : "M6 12h12"} 
                        />
                    </svg>
                </button>
                
                {isCollapsed ? (
                    <div className="flex items-center gap-1 text-sm text-gray-500">
                        <span className="font-semibold text-gray-700">{reply.author}</span>
                        <span className="text-xs text-gray-400">•</span>
                        <span>{reply.likes} {reply.likes === 1 ? 'like' : 'likes'}</span>
                        {reply.replies && reply.replies.length > 0 && (
                            <>
                                <span className="text-xs text-gray-400">•</span>
                                <span>{reply.replies.length} {reply.replies.length === 1 ? 'reply' : 'replies'}</span>
                            </>
                        )}
                    </div>
                ) : (
                    <div className="flex gap-2 sm:gap-3 w-full">
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0">
                            <span className="text-gray-600 font-semibold text-sm sm:text-base">
                                {reply.author.split(' ').map(n => n[0]).join('')}
                            </span>
                        </div>
                        <div className="flex-1 min-w-0 max-w-full">
                            <div className="flex items-center gap-1 sm:gap-2 mb-1">
                                <span className="font-semibold text-gray-900 text-sm sm:text-base">{reply.author}</span>
                                <span className="text-gray-400 text-xs sm:text-sm">•</span>
                                <span className="text-gray-500 text-xs sm:text-sm">{reply.timestamp}</span>
                            </div>
                            <p className="text-gray-800 mb-3 whitespace-pre-wrap">{reply.content}</p>
                            <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
                                <button className="flex items-center gap-1 sm:gap-2 text-gray-500 hover:text-blue-500 transition-colors">
                                    <span>👍</span> 
                                    <span className="font-medium">{reply.likes}</span>
                                </button>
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
                            
                            {/* Reply form when replying to this specific reply */}
                            {replyingTo === reply.id && (
                                <ReplyForm
                                    commentId={reply.id}
                                    onSubmit={(text) => onReplySubmit(text, true)}
                                    onCancel={() => setReplyingTo(null)}
                                    insertFormat={insertFormat}
                                />
                            )}
                            
                            {/* Nested replies */}
                            {reply.replies && reply.replies.length > 0 && renderReplies && (
                                <div className="mt-4 space-y-4">
                                    {renderReplies(reply.replies, parentLevel + 1)}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};