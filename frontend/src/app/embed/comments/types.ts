export interface Comment {
    id: number;
    author: string;
    content: string;
    timestamp: string;
    likes: number;
    replies: Comment[];
    parentId?: number;
    level?: number;
}