export interface Comment {
    id: number;
    commenter: {
        user_id: string | null,
        user_name: string | null,
        user_display_name: string | null,
        user_bio: string | null,
        user_pfp: string | null,
        has_colored_name_effect?: boolean | null;
        name_color?: string | null;
        glow_color?: string | null;
        glow_enabled?: boolean | null;
        glow_animation?: string | null;
        enable_name_effect?: boolean | null;
        avatar_border?: string | null;
        bans?: {
            reason: string,
            unban_at: string,
            issued_by: {
                user_id: string,
                user_name: string,
                user_display_name: string
            }
        }[],
    } | null;
    content: string | null;
    timestamp: string;
    upvotes: number;
    downvotes: number;
    replies: Comment[];
    parent_comment_id: number | null;
    commented_time: string;
    level: number;
    reply_count: number;
    mentions?: string[];
    replying_to?: {
        user_id: string | null,
        user_display_name: string | null
        user_name: string | null;
    }
    commenter_id?: string | null;
    relevance: number;
    upvoters?: {
        user_id: string;
        user_pfp?: string;
        user_name?: string;
        user_display_name?: string;
    }[];
    downvoters?: {
        user_id: string;
        user_pfp?: string;
        user_name?: string;
        user_display_name?: string;
    }[];
    upvoted?: boolean;
    downvoted?: boolean;
    isHighlighted?: boolean;
    attachment?: string | null;
    attachment_is_spoiler?: boolean;
    is_deleted?: boolean;
    is_edited?: boolean;
    comment_section_id?: string;
    error?: string;
    is_pinned?: boolean;
}

export interface UserData {
    userId: string;
    userName: string;
    userDisplayName: string | null;
    userPfp: string | null;
    userBio: string | null;
    has_colored_name_effect?: boolean | null;
    name_color?: string | null;
    glow_color?: string | null;
    glow_enabled?: boolean | null;
    glow_animation?: string | null;
    enable_name_effect?: boolean | null;
    avatar_border?: string | null;
    isModerator?: boolean;
    isBanned?: boolean;
    has_verified: boolean;
    left_comments_before_verification: number;
    verification_limit_expires_on: string;
    banInfo?: {
        reason: string,
        banned_at: string,
        unban_at: string,
        issued_by: {
            user_id: string,
            user_name: string,
            user_display_name: string,
            user_pfp: string,
        }
    }
    warnings?: {
        id: string;
        issued_by: {
            user_display_name: string | null;
        } | null;
        is_automatic: boolean;
        reason: string;
        created_at: string | Date;
    }[]
}

export interface GifResult {
    id: string;
    content_description?: string;
    media_formats: {
        tinygif: {
            url: string;
            duration?: number;
            preview?: string;
            dims?: [number, number];
            size?: number;
        };
        gif?: {
            url: string;
            duration?: number;
            preview?: string;
            dims?: [number, number];
            size?: number;
        };
        mp4?: {
            url: string;
            duration?: number;
            preview?: string;
            dims?: [number, number];
            size?: number;
        };
        webm?: {
            url: string;
            duration?: number;
            preview?: string;
            dims?: [number, number];
            size?: number;
        };
    };
    created?: number;
    hasaudio?: boolean;
    tags?: string[];
}