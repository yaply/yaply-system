// Embed sessions can perform only the operations used by the comments frontend.
const paths = new Set([
  '/api/comments/add_comment', '/api/comments/get_comments', '/api/comments/edit_comment',
  '/api/comments/delete_comment', '/api/comments/pin_comment', '/api/comment_section/lock',
  '/api/reactions/upvote', '/api/reactions/downvote', '/api/reactions/pagination/fetch',
  '/api/user/me', '/api/user/report', '/api/user/read_warn',
  '/api/website/moderation/ban', '/api/website/moderation/unban', '/api/website/settings/fetch_public',
]);
export const canUseEmbedSession = (url: string) => paths.has(url.split('?')[0].replace(/\/+$/, ''));
