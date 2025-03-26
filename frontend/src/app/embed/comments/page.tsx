'use client';
import { 
    RiBold, RiItalic, RiUnderline, RiStrikethrough,
    RiLinkM, RiCodeLine, RiDoubleQuotesL, RiImage2Line,
    RiFileGifLine, RiUserLine, RiEyeCloseLine
} from 'react-icons/ri';
import { MdOutlinePersonOutline } from 'react-icons/md';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Comment {
    id: number;
    author: string;
    content: string;
    timestamp: string;
    likes: number;
    replies: Comment[];
    parentId?: number;
    level?: number;
}


export default function CommentsEmbed() {
    const [isReplyTextareaFocused, setIsReplyTextareaFocused] = useState(false);
    const [replyText, setReplyText] = useState('');
    const [replyingTo, setReplyingTo] = useState<number | null>(null);
    const [collapsedComments, setCollapsedComments] = useState<number[]>([]);
    const [isSortOpen, setIsSortOpen] = useState(false);
    const [sortBy, setSortBy] = useState('newest');
    const [activeDropdown, setActiveDropdown] = useState<number | null>(null);
    const [isTextareaFocused, setIsTextareaFocused] = useState(false);
    const [newComment, setNewComment] = useState('');
    const [comments, setComments] = useState<Comment[]>([
        {
            id: 1,
            author: "John Doe",
            content: "This is a great article! Thanks for sharing.",
            timestamp: "2 hours ago",
            likes: 5,
            replies: []
        },
        {
            id: 2,
            author: "Jane Smith",
            content: "I have a different perspective on this...",
            timestamp: "1 hour ago",
            likes: 3,
            replies: []
        }
    ]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            if (!target.closest('.comment-actions')) {
                setActiveDropdown(null);
            }
        };
    
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as HTMLElement;
            if (!target.closest('.relative')) {
                setIsSortOpen(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const renderReplies = (replies: Comment[], parentLevel: number = 0) => {
        console.log('renderReplies called with:', replies);
        return (
            
            <div className="space-y-4">
                {replies.map(reply => (
                    <div 
                        key={reply.id} 
                        className={`border-l-2 border-gray-100 pl-4 ${
                            reply.level && reply.level > 0 ? 'ml-4 sm:ml-8' : ''
                        }`}
                    >
                        <div className="flex gap-2 sm:gap-3 pt-4">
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
                                </div>
                                <p className="text-gray-800 mb-3 whitespace-pre-wrap">{reply.content}</p>
                                <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
                                    <button className="flex items-center gap-1 sm:gap-2 text-gray-500 hover:text-blue-500 transition-colors">
                                        <span>👍</span> 
                                        <span className="font-medium">{reply.likes}</span>
                                    </button>
                                    <button 
    className="text-gray-500 hover:text-blue-500 transition-colors font-medium"
    onClick={() => {
        console.log('Trying to reply to nested reply:', reply.id, 'Level:', reply.level);
        console.log('Current reply object:', reply);
        setReplyingTo(reply.id);
    }}
>
    Reply
</button>
                                    <button className="text-gray-500 hover:text-blue-500 transition-colors font-medium">
                                        Share
                                    </button>
                                </div>
                                
                                {replyingTo === reply.id && (
    <div className="mt-4">
        <div className="flex items-start gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                <span className="text-blue-600 font-semibold text-sm sm:text-base">CU</span>
            </div>
            <div className="flex-1 min-w-0">
                <div className="relative">
                    <textarea
                        id={`replyTextarea-${reply.id}`}
                        autoFocus
                        placeholder="Write a reply..."
                        className="w-full p-2 sm:p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 
                        focus:border-transparent resize-none text-sm sm:text-base
                        text-gray-800 placeholder-gray-400
                        min-h-[80px]"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onFocus={() => setIsReplyTextareaFocused(true)}
                        maxLength={1000}
                    />
                    {isReplyTextareaFocused && (
                        <div className="absolute bottom-2 right-2 text-xs text-gray-400">
                            {replyText.length}/1000
                        </div>
                    )}
                </div>

                {/* Full formatting toolbar */}
                <motion.div 
                    initial={false}
                    animate={{ 
                        height: isReplyTextareaFocused ? 'auto' : 0,
                        opacity: isReplyTextareaFocused ? 1 : 0
                    }}
                    className="overflow-hidden border-t border-gray-200 mt-2"
                >
                    {/* Copy the complete toolbar from above */}
                </motion.div>

                {/* Reply buttons */}
                <div className="flex justify-end pt-2 gap-2">
                    <button 
                        type="button"
                        onClick={() => {
                            setReplyingTo(null);
                            setReplyText('');
                            setIsReplyTextareaFocused(false);
                        }}
                        className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium text-sm"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={(e) => handleSubmit(e, true)}
                        className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors 
                        font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={!replyText.trim()}
                    >
                        Reply
                    </button>
                </div>
            </div>
        </div>
    </div>
)}
                            </div>
                        </div>
                        {reply.replies.length > 0 && renderReplies(reply.replies, (reply.level || 0) + 1)}
                    </div>
                ))}
            </div>
        );
    };

    const handleSubmit = (e: React.FormEvent, isReply: boolean = false) => {
        e.preventDefault();
        const text = isReply ? replyText : newComment;
        if (!text.trim()) return;
    
        if (replyingTo) {
            console.log('Submitting reply to:', replyingTo, 'with text:', text);
            setComments(prevComments => {
                const findAndAddReply = (comments: Comment[]): Comment[] => {
                    return comments.map(c => {
                        // Check if this is the parent we're replying to
                        if (c.id === replyingTo) {
                            const newReply: Comment = {
                                id: Date.now(),
                                author: "Current User",
                                content: text,
                                timestamp: "Just now",
                                likes: 0,
                                replies: [],
                                parentId: c.id,
                                level: (c.level || 0) + 1 // Increment the nesting level
                            };
                            return {
                                ...c,
                                replies: [...c.replies, newReply]
                            };
                        }
                        // Check nested replies
                        if (c.replies.length > 0) {
                            return {
                                ...c,
                                replies: findAndAddReply(c.replies)
                            };
                        }
                        return c;
                    });
                };
                return findAndAddReply(prevComments);
            });
            setReplyingTo(null);
            setReplyText('');
            setIsReplyTextareaFocused(false);
        } else {
            // New top-level comment
            setComments(prev => [{
                id: Date.now(),
                author: "Current User",
                content: text,
                timestamp: "Just now",
                likes: 0,
                replies: [],
                level: 0
            }, ...prev]);
            setNewComment('');
            setIsTextareaFocused(false);
        }
    };


    const insertFormat = (format: string, isReply: boolean = false) => {
        const textarea = document.querySelector(
            isReply ? `#replyTextarea-${replyingTo}` : '#mainTextarea'
        ) as HTMLTextAreaElement;
        if (!textarea) return;
    
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const text = isReply ? replyText : newComment;
    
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
    
        isReply ? setReplyText(newText) : setNewComment(newText);
};
    return (
        <div className="max-w-2xl mx-auto p-6 sm:p-6 p-3 bg-white min-h-screen">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-2">
                <h2 className="text-lg sm:text-xl font-semibold text-gray-800">
                    {comments.length} {comments.length === 1 ? 'Comment' : 'Comments'}
                </h2>
                <div className="relative w-full sm:w-auto">
                    <button
                        type="button"
                        onClick={() => setIsSortOpen(!isSortOpen)}
                        className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 transition-colors border sm:border-0 rounded"
                    >
                            <span className="font-medium">Sort by: </span>
                            <span>{
                                sortBy === 'newest' ? 'Newest' :
                                sortBy === 'oldest' ? 'Oldest' :
                                'Most Popular'
                            }</span>
                            <svg
                                className={`w-4 h-4 transition-transform duration-200 ${isSortOpen ? 'rotate-180' : ''}`}
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 9l-7 7-7-7"
                                />
                            </svg>
                        </button>
                        
                        {isSortOpen && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="absolute right-0 mt-1 w-48 bg-white rounded-lg shadow-lg py-1 z-20 border"
                            >
                                {[
                                    { value: 'newest', label: 'Newest First' },
                                    { value: 'oldest', label: 'Oldest First' },
                                    { value: 'popular', label: 'Most Popular' }
                                ].map((option) => (
                                    <button
                                        key={option.value}
                                        className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-50 flex items-center justify-between ${
                                            sortBy === option.value ? 'text-blue-500 font-medium' : 'text-gray-700'
                                        }`}
                                        onClick={() => {
                                            setSortBy(option.value);
                                            setIsSortOpen(false);
                                            // Add your sorting logic here
                                        }}
                                    >
                                        {option.label}
                                        {sortBy === option.value && (
                                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                        )}
                                    </button>
                                ))}
                            </motion.div>
                        )}
                    </div>
            </div>
            
            {/* Comment Input Section */}
            <form onSubmit={handleSubmit} className="mb-8 bg-gray-50 p-2 sm:p-4 rounded-lg shadow-sm w-full">
    <div className="flex items-start gap-2 sm:gap-3 w-full">
        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
            <span className="text-blue-600 font-semibold text-sm sm:text-base">CU</span>
        </div>
                    <div className="flex-1 min-w-0">
                        <div className="relative">
                        <textarea
                            id="mainTextarea"
                            value={newComment}
                            onChange={(e) => setNewComment(e.target.value)}
                            onFocus={() => setIsTextareaFocused(true)}
                            className={`w-full p-2 sm:p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 
                            focus:border-transparent resize-none transition-all duration-200 text-sm sm:text-base
                            text-gray-800 placeholder-gray-400
                            ${isTextareaFocused ? 'min-h-[100px] sm:min-h-[120px]' : 'min-h-[40px] sm:min-h-[60px]'}`}
                            placeholder="Write a comment..."
                            maxLength={1000}
                        />
                            {isTextareaFocused && (
                                <div className="absolute bottom-2 right-2 text-xs text-gray-400">
                                    {newComment.length}/1000
                                </div>
                            )}
                        </div>
                        <motion.div 
    initial={false}
    animate={{ 
        height: isTextareaFocused ? 'auto' : 0,
        opacity: isTextareaFocused ? 1 : 0
    }}
    className="overflow-hidden border-t border-gray-200 mt-2"
>
    <div className="overflow-x-auto -mx-2 px-2">
        <div className="flex items-center gap-1 pt-2 w-max">
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Bold"
                onClick={() => insertFormat('bold')}
            >
                <RiBold size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Italic"
                onClick={() => insertFormat('italic')}
            >
                <RiItalic size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Underline"
                onClick={() => insertFormat('underline')}
            >
                <RiUnderline size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Strikethrough"
                onClick={() => insertFormat('strikethrough')}
            >
                <RiStrikethrough size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Add Link"
            >
                <RiLinkM size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Add Code"
                onClick={() => insertFormat('code')}
            >
                <RiCodeLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Quote"
                onClick={() => insertFormat('quote')}
            >
                <RiDoubleQuotesL size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Upload Image"
            >
                <RiImage2Line size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Add GIF"
            >
                <RiFileGifLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Mention User"
            >
                <RiUserLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Spoiler"
                onClick={() => insertFormat('spoiler')}
            >
                <RiEyeCloseLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
        </div>
    </div>
</motion.div>
                        <motion.div 
                            initial={false}
                            animate={{ 
                                height: isTextareaFocused ? 'auto' : 0,
                                opacity: isTextareaFocused ? 1 : 0
                            }}
                            className="overflow-hidden"
                        >
                            <div className="flex justify-end pt-2 gap-2">
                                <button 
                                    type="button"
                                    onClick={() => {
                                        setIsTextareaFocused(false);
                                        setNewComment('');
                                    }}
                                    className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium text-sm"
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit"
                                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                    disabled={!newComment.trim()}
                                >
                                    Post Comment
                                </button>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </form>
    
            {/* Comments List */}
            <div className="space-y-6">
                <AnimatePresence>
                {comments.map((comment) => (
    <motion.div
        key={comment.id}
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
                        onClick={() => {
                            setCollapsedComments(prev => 
                                prev.includes(comment.id) 
                                    ? prev.filter(id => id !== comment.id)
                                    : [...prev, comment.id]
                            );
                        }}
                    >
                        {collapsedComments.includes(comment.id) ? (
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

                {/* Comment content and replies */}
                <motion.div
                    initial={false}
                    animate={{ 
                        height: collapsedComments.includes(comment.id) ? 0 : 'auto',
                        opacity: collapsedComments.includes(comment.id) ? 0 : 1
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
                            onClick={() => {
                                console.log('Clicked reply for ID:', comment.id); // Changed from reply.id to comment.id
                                setReplyingTo(comment.id);
                            }}
                        >
                            Reply
                        </button>
                        <button className="text-gray-500 hover:text-blue-500 transition-colors font-medium">
                            Share
                        </button>
                    </div>

{/* Replies section */}
{comment.replies.length > 0 && (
    <div className="mt-4 pl-10 sm:pl-12 space-y-4">
        {comment.replies.map(reply => (
            <div 
                key={reply.id} 
                className={`border-l-2 border-gray-100 pl-4 ${
                    reply.level && reply.level > 0 ? 'ml-4 sm:ml-8' : ''
                }`}
            >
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
                        </div>
                        <p className="text-gray-800 mb-3 whitespace-pre-wrap">{reply.content}</p>
                        <div className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm">
                            <button className="flex items-center gap-1 sm:gap-2 text-gray-500 hover:text-blue-500 transition-colors">
                                <span>👍</span> 
                                <span className="font-medium">{reply.likes}</span>
                            </button>
                            <button 
                                className="text-gray-500 hover:text-blue-500 transition-colors font-medium"
                                onClick={() => {
                                    console.log('Clicking reply button for reply:', reply.id);
                                    setReplyingTo(reply.id);
                                }}
                            >
                                Reply
                            </button>
                            <button className="text-gray-500 hover:text-blue-500 transition-colors font-medium">
                                Share
                            </button>
                        </div>
                        
                        {/* Nested reply form with complete toolbar */}
                        {replyingTo === reply.id && (
                            <div className="mt-4">
                                <div className="flex items-start gap-2 sm:gap-3">
                                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                                        <span className="text-blue-600 font-semibold text-sm sm:text-base">CU</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="relative">
                                            <textarea
                                                id={`replyTextarea-${reply.id}`}
                                                autoFocus
                                                placeholder="Write a reply..."
                                                className="w-full p-2 sm:p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 
                                                focus:border-transparent resize-none text-sm sm:text-base
                                                text-gray-800 placeholder-gray-400
                                                min-h-[80px]"
                                                value={replyText}
                                                onChange={(e) => setReplyText(e.target.value)}
                                                onFocus={() => setIsReplyTextareaFocused(true)}
                                                maxLength={1000}
                                            />
                                            {isReplyTextareaFocused && (
                                                <div className="absolute bottom-2 right-2 text-xs text-gray-400">
                                                    {replyText.length}/1000
                                                </div>
                                            )}
                                        </div>

                                        {/* Formatting toolbar */}
                                        <motion.div 
                                            initial={false}
                                            animate={{ 
                                                height: isReplyTextareaFocused ? 'auto' : 0,
                                                opacity: isReplyTextareaFocused ? 1 : 0
                                            }}
                                            className="overflow-hidden border-t border-gray-200 mt-2"
                                        >
                                            <div className="overflow-x-auto -mx-2 px-2">
                                                <div className="flex items-center gap-1 pt-2 w-max">
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Bold"
                                                        onClick={() => insertFormat('bold', true)}
                                                    >
                                                        <RiBold size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Italic"
                                                        onClick={() => insertFormat('italic', true)}
                                                    >
                                                        <RiItalic size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Underline"
                                                        onClick={() => insertFormat('underline', true)}
                                                    >
                                                        <RiUnderline size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Strikethrough"
                                                        onClick={() => insertFormat('strikethrough', true)}
                                                    >
                                                        <RiStrikethrough size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Add Link"
                                                    >
                                                        <RiLinkM size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Add Code"
                                                        onClick={() => insertFormat('code', true)}
                                                    >
                                                        <RiCodeLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Quote"
                                                        onClick={() => insertFormat('quote', true)}
                                                    >
                                                        <RiDoubleQuotesL size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Upload Image"
                                                    >
                                                        <RiImage2Line size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Add GIF"
                                                    >
                                                        <RiFileGifLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Mention User"
                                                    >
                                                        <RiUserLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                                        title="Spoiler"
                                                        onClick={() => insertFormat('spoiler', true)}
                                                    >
                                                        <RiEyeCloseLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>

                                        {/* Reply buttons */}
                                        <div className="flex justify-end pt-2 gap-2">
                                            <button 
                                                type="button"
                                                onClick={() => {
                                                    setReplyingTo(null);
                                                    setReplyText('');
                                                    setIsReplyTextareaFocused(false);
                                                }}
                                                className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium text-sm"
                                            >
                                                Cancel
                                            </button>
                                            <button 
                                                onClick={(e) => handleSubmit(e, true)}
                                                className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors 
                                                font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                                                disabled={!replyText.trim()}
                                            >
                                                Reply
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                {/* Recursive rendering of nested replies */}
                {reply.replies.length > 0 && renderReplies(reply.replies, (reply.level || 0) + 1)}
            </div>
        ))}
    </div>
)}

                    {/* Reply form */}
{/* Reply form */}
{replyingTo === comment.id && (
    <div className="mt-4 pl-10 sm:pl-12">
        <div className="flex items-start gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                <span className="text-blue-600 font-semibold text-sm sm:text-base">CU</span>
            </div>
            <div className="flex-1 min-w-0">
                <div className="relative">
                    <textarea
                        id="replyTextarea"
                        autoFocus
                        placeholder="Write a reply..."
                        className="w-full p-2 sm:p-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 
                        focus:border-transparent resize-none text-sm sm:text-base
                        text-gray-800 placeholder-gray-400
                        min-h-[80px]"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        onFocus={() => setIsReplyTextareaFocused(true)}
                        maxLength={1000}
                    />
                    {isReplyTextareaFocused && (
                        <div className="absolute bottom-2 right-2 text-xs text-gray-400">
                            {replyText.length}/1000
                        </div>
                    )}
                </div>
                
                {/* Formatting toolbar for replies */}
                <motion.div 
                    initial={false}
                    animate={{ 
                        height: isReplyTextareaFocused ? 'auto' : 0,
                        opacity: isReplyTextareaFocused ? 1 : 0
                    }}
                    className="overflow-hidden border-t border-gray-200 mt-2"
                >
                    <div className="overflow-x-auto -mx-2 px-2">
                        <div className="flex items-center gap-1 pt-2 w-max">
                            <button
                                type="button"
                                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                                title="Bold"
                                onClick={() => insertFormat('bold', true)}
                            >
                                <RiBold size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                            </button>
                            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Italic"
                onClick={() => insertFormat('italic')}
            >
                <RiItalic size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Underline"
                onClick={() => insertFormat('underline')}
            >
                <RiUnderline size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Strikethrough"
                onClick={() => insertFormat('strikethrough')}
            >
                <RiStrikethrough size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Add Link"
            >
                <RiLinkM size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Add Code"
                onClick={() => insertFormat('code')}
            >
                <RiCodeLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Quote"
                onClick={() => insertFormat('quote')}
            >
                <RiDoubleQuotesL size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Upload Image"
            >
                <RiImage2Line size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Add GIF"
            >
                <RiFileGifLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Mention User"
            >
                <RiUserLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
            <button
                type="button"
                className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                title="Spoiler"
                onClick={() => insertFormat('spoiler')}
            >
                <RiEyeCloseLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
            </button>
                        </div>
                    </div>
                </motion.div>

                <div className="flex justify-end pt-2 gap-2">
                    <button 
                        type="button"
                        onClick={() => {
                            setReplyingTo(null);
                            setReplyText('');
                            setIsReplyTextareaFocused(false);
                        }}
                        className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium text-sm"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={(e) => handleSubmit(e, true)}
                        className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors 
                        font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        disabled={!replyText.trim()}
                    >
                        Reply
                    </button>
                </div>
            </div>
        </div>
    </div>
)}
                </motion.div>
            </div>

            {/* Comment actions (three dots menu) */}
            <div className="relative comment-actions">
                <button 
                    className="text-gray-400 hover:text-gray-600 transition-all px-2"
                    onClick={() => setActiveDropdown(activeDropdown === comment.id ? null : comment.id)}
                >
                    •••
                </button>
                {activeDropdown === comment.id && (
                    <motion.div 
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="absolute right-0 top-6 bg-white border rounded-lg shadow-lg py-1 min-w-[120px] z-10"
                    >
                        <button className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                            Report
                        </button>
                        <button className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                            Copy Link
                        </button>
                    </motion.div>
                )}
            </div>
        </div>
    </motion.div>
))}
                </AnimatePresence>
            </div>
            
        </div>
    );
}