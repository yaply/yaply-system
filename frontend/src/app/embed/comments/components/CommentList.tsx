import { useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Comment as CommentType } from '../types';
import { Comment } from '../components/Comment';


interface CommentListProps {
    comments: CommentType[];
    replyingTo: number | null;
    setReplyingTo: (value: number | null) => void;
    handleSubmit: (comment: string) => void;
    insertFormat: (text: string) => void;
    setIsLoading: (value: boolean) => void;
}

function CommentList({ comments, replyingTo, setReplyingTo, handleSubmit, insertFormat, setIsLoading }: CommentListProps) {
    useEffect(() => {
        if (comments.length > 0) {
            setIsLoading(false);
        }
    }, [comments]);

    return (
        <div className="space-y-6">
            <AnimatePresence>
                {comments.map((comment) => (
                    <Comment
                        key={comment.id}
                        comment={comment}
                        replyingTo={replyingTo}
                        setReplyingTo={setReplyingTo}
                        onReplySubmit={handleSubmit}
                        insertFormat={insertFormat}
                    />
                ))}
            </AnimatePresence>
        </div>
    );
}

export default CommentList;
