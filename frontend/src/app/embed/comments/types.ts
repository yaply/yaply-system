export interface Comment {
    id: number;
    author: string;
    content: string;
    timestamp: string;
    upvotes: number;
    downvotes: number;
    replies: Comment[];
    parent_comment_id?: number;
    commented_time: string;
    level?: number;
    reply_count: number;
}