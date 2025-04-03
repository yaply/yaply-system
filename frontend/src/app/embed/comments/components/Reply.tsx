import { Comment } from "../types"; // Ensure path is correct
import { ReplyForm } from "./ReplyForm"; // Ensure path is correct
import { motion } from "framer-motion";
// Removed useState as it wasn't used directly

interface ReplyProps {
  reply: Comment;
  replyingTo: number | null;
  setReplyingTo: (id: number | null) => void;
  // !!! IMPORTANT: Ensure this matches the signature in Comment.tsx !!!
  // It likely should be (text: string, parentId: number)
  onReplySubmit: (text: string, parentId: number) => void;
  insertFormat: (format: string, isReply?: boolean) => void;
  // This function is passed down from the parent (Comment.tsx)
  renderReplies?: (replies: Comment[], parentLevel: number) => React.ReactNode;
  isCollapsed: boolean;
  toggleCollapse: () => void;
  parentLevel: number; // The actual nesting level of THIS reply
  onVote: (commentId: number, voteType: "up" | "down" | null) => void;
  currentVote?: "up" | "down" | null;
  id?: string; // HTML ID for the element
  isActive?: boolean; // For keyboard navigation highlighting
  // isNavigating prop might be unnecessary if scroll handled differently
  isNavigating?: boolean;
}

export const Reply = ({
  reply,
  replyingTo,
  setReplyingTo,
  onReplySubmit, // Make sure signature matches parent's expectation
  insertFormat,
  renderReplies, // The recursive function passed from parent
  isCollapsed,
  toggleCollapse,
  parentLevel, // This reply's actual level
  onVote,
  currentVote = null,
  id,
  isActive = false,
  isNavigating = false, // Keep or remove based on final implementation
}: ReplyProps) => {
  const handleVote = (voteType: "up" | "down") => {
    // Toggle vote or set new vote
    if (currentVote === voteType) {
      onVote(reply.id, null); // Remove vote
    } else {
      onVote(reply.id, voteType); // Add/change vote
    }
  };

  // --- THE ONLY CLASSNAME CHANGE ---
  // REMOVED 'pl-4' from this outermost container class.
  // Added active highlighting based on isActive prop.
  const containerClassName = `border-l-2 border-gray-100 relative group ${
    isActive ? "comment-active-highlight" : "" // Example active class
  }`;
  // --- END CLASSNAME CHANGE ---

  console.log(reply.content);
  console.log(parentLevel);

  const COLOR_MAP: Record<number, string> = {
    3: "red-400",
    4: "blue-300",
    5: "orange-100",
  };

  const getColor = (level: number) => {
    return COLOR_MAP[level];
  };

  console.log(getColor(parentLevel));

  return (
    // This outermost div has the border, but NO padding/margin for indentation.
    // Indentation is controlled by the PARENT's styled wrapper div.
    <div id={id} className={containerClassName}>
      {/* Clickable area to toggle collapse, positioned over the border */}
      <div
        className="absolute -left-px top-0 w-2 h-full cursor-pointer hover:bg-gray-200 rounded transition-colors" // Use -left-px to precisely overlay the border
        onClick={toggleCollapse}
        title={isCollapsed ? "Expand thread" : "Collapse thread"} // Tooltip for accessibility
      />
      {/* This inner flex container holds the avatar and content. */}
      {/* ADDED pl-4 HERE to push content away from the left border/toggle area. */}
      <div
        className={
          parentLevel > 2
            ? "gap-2 sm:gap-3 bg-" + getColor(parentLevel)
            : "flex gap-2 sm:gap-3 pl-4"
        }
      >
        {/* Avatar */}
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 mt-1">
          <span className="text-gray-600 font-semibold text-xs sm:text-sm">
            {reply.author
              ?.split(" ")
              .map((n) => n[0])
              .join("") || "?"}
          </span>
        </div>
        {/* Main content area (author, text, actions, nested replies) */}
        <div className="flex-1 min-w-0">
          {/* Header: Author, Timestamp, Collapse Button */}
          <div className="flex items-center gap-1 sm:gap-2 mb-1">
            <span className="font-semibold text-gray-900 text-sm sm:text-base">
              {reply.author || "User"}
            </span>
            <span className="text-gray-400 text-xs sm:text-sm">•</span>
            <span className="text-gray-500 text-xs sm:text-sm">
              {reply.timestamp || "timestamp"}
            </span>
            {/* Collapse Button */}
            <button
              className="ml-auto text-gray-400 hover:text-gray-600 rounded p-0.5 hover:bg-gray-100" // Use ml-auto to push to the right
              onClick={toggleCollapse}
              title={isCollapsed ? "Expand" : "Collapse"}
            >
              {isCollapsed ? (
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 5a1 1 0 011 1v3h3a1 1 0 110 2h-3v3a1 1 0 11-2 0v-3H6a1 1 0 110-2h3V6a1 1 0 011-1z"
                    clipRule="evenodd"
                  />
                </svg> // Plus Icon
              ) : (
                <svg
                  className="w-4 h-4"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5 10a1 1 0 011-1h8a1 1 0 110 2H6a1 1 0 01-1-1z"
                    clipRule="evenodd"
                  />
                </svg> // Minus Icon
              )}
            </button>
          </div>
          {/* Collapsable area using Framer Motion */}
          <motion.div
            initial={false} // Don't animate on initial render
            animate={{
              height: isCollapsed ? 0 : "auto", // Animate height
              opacity: isCollapsed ? 0 : 1, // Animate opacity
              marginTop: isCollapsed ? "0px" : "4px", // Add margin when open
            }}
            transition={{ duration: 0.2, ease: "easeOut" }} // Smooth transition
            className="overflow-hidden" // Needed for height animation
          >
            {/* Reply Text */}
            <p className="text-gray-800 mb-3 whitespace-pre-wrap text-sm sm:text-base">
              {reply.content || ""}
            </p>

            {/* Actions: Voting, Reply, Share */}
            <div className="flex items-center gap-4 sm:gap-5 text-xs sm:text-sm">
              {/* Voting Section */}
              <div className="flex items-center gap-0">
                <button
                  onClick={() => handleVote("up")}
                  className={`p-1 hover:bg-gray-100 rounded ${
                    currentVote === "up"
                      ? "text-orange-500"
                      : "text-gray-400 hover:text-gray-600"
                  }`}
                  aria-label="Upvote"
                >
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M12 4l8 8h-6v8h-4v-8H4l8-8z" />
                  </svg>
                </button>
                <span
                  className={`font-medium text-sm w-5 text-center ${
                    currentVote === "up"
                      ? "text-orange-500"
                      : currentVote === "down"
                      ? "text-blue-500"
                      : "text-gray-600"
                  }`}
                >
                  {reply.upvotes || 0}
                </span>
                <button
                  onClick={() => handleVote("down")}
                  className={`p-1 hover:bg-gray-100 rounded ${
                    currentVote === "down"
                      ? "text-blue-500"
                      : "text-gray-400 hover:text-gray-600"
                  }`}
                  aria-label="Downvote"
                >
                  <svg
                    className="w-5 h-5"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M12 20l-8-8h6V4h4v8h6l-8 8z" />
                  </svg>
                </button>
              </div>
              {/* Reply Button */}
              <button
                className="text-gray-500 hover:text-blue-600 transition-colors font-medium"
                onClick={() => setReplyingTo(reply.id)} // Set state to reply TO THIS reply
              >
                Reply
              </button>
              {/* Share Button (Example) */}
              <button className="text-gray-500 hover:text-blue-600 transition-colors font-medium">
                Share
              </button>
            </div>

            {/* --- Render Nested Replies using the Prop --- */}
            {/* Check if not collapsed, replies exist, and the render function was passed */}
            {!isCollapsed &&
              reply.replies &&
              reply.replies.length > 0 &&
              renderReplies && (
                // Add margin-top for spacing before nested replies start
                <div className="mt-4">
                  {/*
                                   Call the renderReplies function passed from the parent.
                                   Pass the nested replies array and THIS reply's actual level.
                                   The parent's renderReplies function handles the indentation logic.
                                */}
                  {renderReplies(reply.replies, parentLevel)}
                </div>
              )}
            {/* --- End Nested Replies --- */}
          </motion.div>{" "}
          {/* End collapsable motion.div */}
        </div>{" "}
        {/* End Content flex-1 */}
      </div>{" "}
      {/* End Inner flex container (avatar + content) */}
      {/* Reply Form (shown when replyingTo matches this reply's ID) */}
      {/* Placed AFTER the main content flex div, but INSIDE the outer container */}
      {/* Added padding to align it visually with the content above */}
      {replyingTo === reply.id && (
        <div className="mt-4 pl-4">
          {" "}
          {/* Match content padding */}
          <ReplyForm
            commentId={reply.id}
            // IMPORTANT: Pass the correct parent ID (this reply's ID) to the submit handler
            onSubmit={(text) => onReplySubmit(text, reply.id)}
            onCancel={() => setReplyingTo(null)}
            insertFormat={insertFormat}
          />
        </div>
      )}
    </div> // End Outermost container div
  );
};
