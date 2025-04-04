export interface Comment {
    id: number;
    author: string;
    content: string;
    timestamp: string;
    upvotes: number;
    downvotes: number;
    replies: Comment[];
    parent_comment_id: number | null;
    commented_time: string;
    level: number;
    reply_count: number;
    mentions?: string[];
    replyingToAuthor?: string;
    replyingToId?: number;
}