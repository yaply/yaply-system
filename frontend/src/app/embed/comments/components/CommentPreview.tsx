import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import { Comment as CommentType, UserData } from "../types";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { sanitizeComment } from "../hooks/useSanitizeComment";
import { RiShieldStarLine } from "react-icons/ri";
import { CommentActions } from "./CommentActions";

interface CommentProps {
  comment: CommentType;
  mods: string[]; // Array of moderator IDs	
  mentionableUsers: string[];
  userData: UserData | null;
  setComments: (value: CommentType[]) => void;
  comments: CommentType[];
  setPinnedComment: (value: CommentType | null) => void;
  isCommentSectionLocked: boolean;
}

export const CommentPreview = ({
  comment,
  mods,
  mentionableUsers,
  userData,
  setComments,
  comments,
  setPinnedComment,
  isCommentSectionLocked
}: CommentProps) => {
  // Helper function to format timestamp based on time difference
  function formatTimestamp(date: string) {
    console.log("Format Timestamp was ran.");
    const now: Date = new Date(); // Ensure 'now' is a Date object
    const commentDate: Date = new Date(date); // Parse ISO 8601 datetime string
    console.log(commentDate);
    const diffInSeconds: number = Math.floor(
      (now.getTime() - commentDate.getTime()) / 1000
    ); // Use getTime() to ensure numeric operations

    if (diffInSeconds < 60) {
      return "Just now";
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes} minute${minutes > 1 ? "s" : ""} ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours} hour${hours > 1 ? "s" : ""} ago`;
    } else if (diffInSeconds < 604800) {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days} day${days > 1 ? "s" : ""} ago`;
    } else if (diffInSeconds < 2592000) {
      const weeks = Math.floor(diffInSeconds / 604800);
      return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
    } else {
      const months = Math.floor(diffInSeconds / 2592000);
      return `${months} month${months > 1 ? "s" : ""} ago`;
    }
  }

  function formatTimestamp__unix(timestamp: number) {
    console.log("Format Timestamp was ran.");
    const now: Date = new Date(); // Ensure 'now' is a Date object
    const commentDate: Date = new Date(timestamp * 1000); // Convert Unix timestamp to milliseconds
    console.log(commentDate);
    const diffInSeconds: number = Math.floor(
      (now.getTime() - commentDate.getTime()) / 1000
    ); // Use getTime() to ensure numeric operations

    if (diffInSeconds < 60) {
      return "Just now";
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes} minute${minutes > 1 ? "s" : ""} ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours} hour${hours > 1 ? "s" : ""} ago`;
    } else if (diffInSeconds < 604800) {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days} day${days > 1 ? "s" : ""} ago`;
    } else if (diffInSeconds < 2592000) {
      const weeks = Math.floor(diffInSeconds / 604800);
      return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
    } else {
      const months = Math.floor(diffInSeconds / 2592000);
      return `${months} month${months > 1 ? "s" : ""} ago`;
    }
  }

  const formatMentions = () => {
    if (comment.content) {
      comment.content = sanitizeComment(comment.content);

      console.log("Comment has content");
      const mentionRegex = /(?<!<a[^>]*?>)@(\w+)/g;
      comment.content = comment.content.replace(mentionRegex, (match, username) => {
        console.log("Looping through each mention match:", match); // Debugging line
        const user = mentionableUsers.find((user) => {
          console.log("======== START FORMAT MENTIONS COMMENT PREVIEW DEBUG ========");
          console.log("Mentionable user:", user)
          console.log("Username to match with:", username)
          console.log("Username from :::", user.split(":::")[1]);
          const [, userName] = user.split(":::");
          console.log("======== END FORMAT MENTIONS COMMENT PREVIEW DEBUG ========");
          return userName === username;
        });

        if (user) {
          console.log("Found user:", user); // Debugging line
          const [displayName, userName, , UUID] = user.split(":::");
          if (comment.mentions) comment.mentions.push(UUID); // Add the UUID to the mentions array
          else comment.mentions = [UUID]; // Initialize the mentions array if it doesn't exist
          return `<a href="${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
        }

        return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`; // If no match, keep the original mention
      });

      return comment.content;
    }
  }

  const getDisplayNameStyle = (): React.CSSProperties => {
    const style: React.CSSProperties = {};

    if (comment.commenter?.has_colored_name_effect === false) return style
    if (comment.commenter?.enable_name_effect === false) return style

    // Only apply name color if user has set one
    if (comment.commenter?.name_color) {
      style.color = comment.commenter?.name_color;
    }

    // If glow is enabled, apply glow effects
    if (comment.commenter?.glow_enabled && comment.commenter.glow_color) {
      const glowIntensity = "0 0 10px";
      style.textShadow = `${glowIntensity} ${comment.commenter.glow_color}, ${glowIntensity} ${comment.commenter.glow_color}`;

      // Apply optional animation (only if valid)
      if (comment.commenter.glow_animation && comment.commenter.glow_animation !== "none") {
        if (comment.commenter.glow_animation === 'pulse') style.animation = `${comment.commenter.glow_animation}-glow 2s ease-in-out infinite`;
      }
    }

    return style;
  };

  return (
    <AnimatePresence mode="wait">
        <style jsx>{`
          @keyframes pulse-glow {
            0%,
            100% {
              text-shadow: 0 0 5px ${comment.commenter?.glow_color}, 0 0 10px ${comment.commenter?.glow_color}, 0 0 15px ${comment.commenter?.glow_color};
            }
            50% {
              text-shadow: 0 0 10px ${comment.commenter?.glow_color}, 0 0 20px ${comment.commenter?.glow_color}, 0 0 30px ${comment.commenter?.glow_color};
            }
          }
        `}</style>

        <motion.div
          id={String(comment.id)}
          key="normal-comment"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={`group border-b border-border last:border-0`}
        >
          <div className="flex gap-2 sm:gap-3 py-3 sm:py-4"> {/* Adjusted padding to py if needed */}

            <div className="w-8 h-8 mt-1 sm:w-10 sm:h-10 rounded-full bg-foreground-hover flex items-center justify-center flex-shrink-0">
              {comment.commenter && comment.commenter.user_pfp ? (
                        <Image 
                            src={comment.commenter.user_pfp} 
                            alt="User Profile" 
                            width={40}
                            height={40}
                            className="w-full h-full rounded-full object-cover" 
                        />
                    ) : (
                        <span className="text-text-primary font-semibold text-sm sm:text-base">??</span>
                    )}
            </div>

            <div className="flex-1 min-w-0">
              {/* Container for Name and Badge */}
              <div className="flex items-center justify-between gap-1 sm:gap-2">
                <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                  <span className="font-semibold text-text-primary text-sm sm:text-base flex items-center flex-wrap">
                    <span style={getDisplayNameStyle()}>
                      {comment.commenter?.user_display_name || "Anonymous"}
                    </span>
                    {mods.includes(comment.commenter?.user_id || '') && comment.commenter?.user_display_name && (
                      <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-primary-foreground bg-primary rounded-full">
                        <RiShieldStarLine className="h-3.5 w-3.5" />
                        Moderator
                      </span>
                    )}
                  </span>
                </div>
                <CommentActions
                  commentId={comment.id}
                  commentObj={comment}
                  setEditingId={() => {}} // No-op for preview
                  userData={userData}
                  setComments={setComments}
                  comments={comments}
                  setPinnedComment={setPinnedComment}
                  isCommentSectionLocked={isCommentSectionLocked}
                  mods={mods}
                />
              </div>

              {/* Timestamp on a new line */}
              <span className="text-text-secondary text-xs sm:text-sm block mt-0.5 mb-1.5"> {/* Added block, mt-0.5 and mb-1.5 */}
                {isNaN(Number(comment.commented_time)) ? formatTimestamp(comment.commented_time) : formatTimestamp__unix(Number(comment.commented_time))}
              </span>
              
              <motion.div
                initial={false}
                className="overflow-hidden w-full max-w-full"
              >
                  <div className="pl-0"> {/* Adjusted padding: Original was pl-12.5, review if this still makes sense or should be 0 or smaller */}
                  <MarkdownRenderer content={formatMentions() || ""} />
                    {/* Render the image if it exists */}
                    {comment.attachment && (
                      <div className="mt-4 pb-2 relative">
                        {comment.attachment_is_spoiler ? (
                          <div
                            className="relative w-full max-w-full max-h-64 rounded-lg shadow-md bg-black flex items-center justify-center cursor-pointer"
                            style={{ height: "auto", aspectRatio: "16/9" }}
                            onClick={(e) => {
                              const target = e.currentTarget;
                              target.style.display = "none";
                              const img = target.nextElementSibling as HTMLImageElement;
                              if (img) img.style.display = "block";
                            }}
                          >
                            <div className="text-center">
                              <span className="text-white font-semibold text-lg sm:text-xl block">
                              Spoiler
                              </span>
                              <span className="text-gray-300 text-sm sm:text-base mt-1 block">
                              Click to reveal
                              </span>
                            </div>
                          </div>
                        ) : null}
                        <Image
                          src={comment.attachment}
                          alt="Attachment"
                          width={256}
                          height={256}
                          unoptimized
                          className="max-w-full max-h-64 rounded-lg shadow-md"
                          style={{
                            objectFit: "contain",
                            display: comment.attachment_is_spoiler ? "none" : "block",
                          }}
                        />
                      </div>
                    )}
                </div>
              </motion.div>
            </div>
            
          </div>
        </motion.div>
    </AnimatePresence>
  );
};

export default CommentPreview;