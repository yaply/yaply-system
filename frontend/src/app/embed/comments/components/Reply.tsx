import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Comment, UserData, GifResult } from "../types"; // Ensure path is correct
import { ReplyForm } from "./ReplyForm"; // Ensure path is correct
import { AnimatePresence, motion } from "framer-motion";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { CommentActions } from "./CommentActions";
import {
  RiEyeCloseLine,
  RiShieldStarLine,
  RiForbid2Line,
} from "react-icons/ri";
import Edit from "./Edit";
import { ProfilePopout } from "./ProfilePopout";
import { PopoverPortal } from "./PopoverPortal";
import VotersPopup from "./VotersPopup";

function formatRepliedContent(raw?: string) {
  if (!raw) return null;

  let content = raw;

  // Handle spoilers
  content = content.replace(/\|\|.*?\|\|/g, "(Spoiler hidden)");

  // Remove markdown characters FIRST (except brackets for links)
  content = content.replace(/[*\-`~_>]/g, "");

  // Handle links [text](url) AFTER removing other markdown

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  content = content.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, url) => {
    return `<span class="text-primary">${text}</span>`;
  });

  // Remove any remaining brackets and parentheses (but keep dashes)
  content = content.replace(/[\[\]()]/g, "");

  // Trim + limit length to 30 chars
  // If content is wrapped in a single <span>...</span>, don't slice inside the tag
  if (content.startsWith("<span") && content.endsWith("</span>")) {
    // Find the closing '>' of the opening <span ...>
    const openTagEnd = content.indexOf(">") + 1;
    const closeTagStart = content.lastIndexOf("</span>");
    const inner = content.slice(openTagEnd, closeTagStart);
    if (inner.length > 30) {
      content =
        content.slice(0, openTagEnd) +
        inner.slice(0, 30) +
        "…" +
        content.slice(closeTagStart);
    }
  } else if (content.length > 30) {
    content = content.slice(0, 30) + "…";
  }

  return content;
}

interface ReplyProps {
  reply: Comment;
  replyingTo: number | null;
  setReplyingTo: (id: number | null) => void;
  rawThreadReplies: Comment[] | undefined;
  onReplySubmit: (text: string, parentId: number | null) => void;
  insertFormat: (format: string, parentId?: number | null) => void;
  renderReplies?: (replies: Comment[], parentLevel: number) => React.ReactNode;
  isCollapsed: boolean;
  toggleCollapse: () => void;
  parentLevel: number; // Still useful for the recursive renderReplies call, even if not used for styling here
  // Removed maxInternalIndentLevel prop
  onVote: (commentId: number, voteType: "up" | "down" | null) => void;
  // currentVote?: "up" | "down" | null; // Unused prop
  id?: string; // HTML ID for the element
  isActive?: boolean; // For keyboard navigation highlighting
  // isNavigating?: boolean; // Unused prop
  userData: UserData | null;
  openImageModal: (imageUrl: string) => void;
  errorWhenSubmitting?: string | null;
  editingId: number | null;
  setEditingId: (value: number | null) => void;
  sectionId: string;
  comments: Comment[];
  setComments: (value: Comment[]) => void;
  setErrorWhenSubmitting: (value: string | null) => void;
  whichCommentError: number | null;
  setWhichCommentError: (value: number | null) => void;
  setPinnedComment: (value: Comment | null) => void;
  mods: string[];
  mentionableUsers: string[];
  setMentionableUsers: (users: string[]) => void;
  isCommentSectionLocked: boolean;
  gifResults: GifResult[];
  handleFetchGifs: (query: string) => Promise<void>;
  canPostCommentsBecauseOfAccountAgeRequirement?: boolean | null;
  allowAttachments: boolean;
  allowUpvoting: boolean;
  attachmentsDisabledGlobally: boolean;
}

const ReplyComponent = ({
  reply,
  replyingTo,
  setReplyingTo,
  rawThreadReplies,
  onReplySubmit,
  insertFormat,
  renderReplies,
  isCollapsed,
  toggleCollapse,
  parentLevel, // Keep parentLevel for recursive call logic
  // maxInternalIndentLevel removed
  onVote,
  // currentVote = null, // Unused variable
  id,
  isActive = false,
  // isNavigating = false, // Unused variable
  userData,
  openImageModal,
  errorWhenSubmitting,
  editingId,
  setEditingId,
  sectionId,
  comments,
  setComments,
  setErrorWhenSubmitting,
  whichCommentError,
  setWhichCommentError,
  setPinnedComment,
  mods,
  mentionableUsers,
  setMentionableUsers,
  isCommentSectionLocked,
  gifResults,
  handleFetchGifs,
  canPostCommentsBecauseOfAccountAgeRequirement,
  allowAttachments,
  allowUpvoting,
  attachmentsDisabledGlobally,
}: ReplyProps) => {
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
  const [isSpoilerRevealed, setIsSpoilerRevealed] = useState(false);

  const landing_page_url = process.env.NEXT_PUBLIC_LANDING_PAGE_URL;

  console.log("This is section ID from Reply: " + sectionId);

  const react = (
    voteType: "up" | "down",
    commentId: string | number,
    userId: string
  ) => {
    const accessToken = localStorage.getItem("access_token");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`;
    }

    fetch(
      backendUrl +
        "/api/reactions/" +
        (voteType === "up" ? "upvote" : "downvote"),
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          commentId: commentId,
          userId: userId,
        }),
      }
    );
  };

  const borderColorPalette = [
    "border-sky-400/30",
    "border-emerald-400/30",
    "border-amber-400/30",
    "border-rose-400/30",
    "border-violet-400/30",
    "border-teal-400/30",
  ];

  const hoverBgColorPalette = [
    "hover:bg-sky-400/40",
    "hover:bg-emerald-400/40",
    "hover:bg-amber-400/40",
    "hover:bg-rose-400/40",
    "hover:bg-violet-400/40",
    "hover:bg-teal-400/40",
  ];

  // Determine the color for the current reply based on its parentLevel
  // parentLevel is 0-indexed for depth (e.g., first direct replies are level 0)
  const colorIndex = parentLevel % borderColorPalette.length;
  const dynamicBorderColor = borderColorPalette[colorIndex];
  const dynamicHoverBgColor = hoverBgColorPalette[colorIndex];

  const [isPopoutVisible, setIsPopoutVisible] = useState(false); // Renamed state
  const [avatarRect, setAvatarRect] = useState<DOMRect | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false); // State for touch detection
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null); // Renamed ref
  const avatarWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPopoutVisible) {
      return; // Only run if popout is visible
    }

    const handleScroll = () => {
      if (avatarWrapperRef.current) {
        // Recalculate rect on scroll and update state
        setAvatarRect(avatarWrapperRef.current.getBoundingClientRect());
      } else {
        // If ref is lost for some reason, hide popout
        setIsPopoutVisible(false);
      }
    };

    window.addEventListener("scroll", handleScroll, true); // Use capture phase
    window.addEventListener("resize", handleScroll, true); // Also update on resize

    return () => {
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll, true);
    };
  }, [isPopoutVisible]);

  // --- Detect Touch Device on Mount ---
  useEffect(() => {
    const touch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    setIsTouchDevice(touch);
  }, []);

  // --- Desktop Hover Logic ---
  const startHideTimeout = () => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    hideTimeoutRef.current = setTimeout(() => {
      setIsPopoutVisible(false);
    }, 200);
  };

  const clearHideTimeout = () => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
  };

  const handleMouseEnter = () => {
    if (!isTouchDevice && avatarWrapperRef.current) {
      clearHideTimeout();
      const rect = avatarWrapperRef.current.getBoundingClientRect();
      setAvatarRect(rect);
      setIsPopoutVisible(true);
    }
  };

  const handleMouseLeave = () => {
    if (!isTouchDevice) {
      startHideTimeout();
    }
  };

  // --- Mobile Click/Tap Logic ---
  // --- Mobile Click/Tap Logic - Updated for Firefox ---
  const handleClick = (e: React.MouseEvent) => {
    // Prevent the click from bubbling up
    e.stopPropagation();

    if (!isTouchDevice) {
      // On desktop, don't handle click - let hover work
      return;
    }

    const currentRect =
      avatarWrapperRef.current?.getBoundingClientRect() || null;
    if (currentRect) {
      setAvatarRect(currentRect);
      setIsPopoutVisible((prev) => !prev);
    }
  };

  // --- Effect for Click Outside (Mobile Only) ---
  useEffect(() => {
    if (!isPopoutVisible || !isTouchDevice) {
      return;
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (
        avatarWrapperRef.current &&
        !avatarWrapperRef.current.contains(event.target as Node)
      ) {
        setIsPopoutVisible(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isPopoutVisible, isTouchDevice]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      clearHideTimeout();
    };
  }, []);

  // handle formatting mentions back after user clicks edit -> cancel
  const onCancelEdit = () => {
    setEditingId(null);
    if (reply.content) {
      console.log("Comment has content");
      const mentionRegex = /@([\w-]+)/g;
      reply.content = reply.content.replace(mentionRegex, (match, username) => {
        console.log("Looping through each mention match:", match); // Debugging line
        const user = mentionableUsers.find((user) => {
          const [, userName] = user.split(":::");
          return userName === username;
        });

        if (user) {
          console.log("Found user:", user); // Debugging line
          const [displayName, userName, , UUID] = user.split(":::");
          if (reply.mentions)
            reply.mentions.push(UUID); // Add the UUID to the mentions array
          else reply.mentions = [UUID]; // Initialize the mentions array if it doesn't exist
          return `<a href="${landing_page_url}/user/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
        }

        return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`; // If no match, keep the original mention
      });
    }
  };

  const handleVote = (voteType: "up" | "down") => {
    if (!userData) return; // Ensure userData is available

    const currentVoteText = reply.upvoted
      ? "up"
      : reply.downvoted
      ? "down"
      : null;
    // If clicking the same vote type, treat as removing the vote
    if (currentVoteText === voteType) {
      onVote(reply.id, null);
      react(voteType, reply.id, reply.commenter_id || "1234567890");

      if (voteType === "up") {
        reply.relevance -= 1;
        reply.upvoted = false;
      } else {
        reply.relevance += 1;
        reply.downvoted = false;
      }
    } else {
      onVote(reply.id, voteType);
      react(voteType, reply.id, reply.commenter_id || "1234567890");

      if (!currentVoteText) {
        if (voteType === "up") {
          reply.relevance += 1;
          reply.upvoted = true;
        } else {
          reply.relevance -= 1;
          reply.downvoted = true;
        }
      } else {
        if (voteType === "up") {
          reply.relevance += 2;
          reply.upvoted = true;
          reply.downvoted = false;
        } else {
          reply.relevance -= 2;
          reply.downvoted = true;
          reply.upvoted = false;
        }
      }
    }
  };

  // fetch the data for the replying to comment
  const [repliedContent, setRepliedContent] = useState<{
    content: string | null;
    user_pfp: string | null;
    user_display_name: string;
    user_name: string;
    has_attachment: boolean;
    is_deleted: boolean;
  } | null>(null);
  useEffect(() => {
    if (reply.parent_comment_id || reply.replying_to) {
      // find the comment from comments array with id === parent_comment_id
      // Recursively search for the parent comment in the nested comments structure
      function findCommentById(
        commentsArr: Comment[],
        id: number | null | undefined
      ): Comment | undefined {
        if (!id) return undefined;
        for (const comment of commentsArr) {
          if (comment.id === id) return comment;
          if (comment.replies && comment.replies.length > 0) {
            const found = findCommentById(comment.replies, id);
            if (found) return found;
          }
        }
        return undefined;
      }
      const allComments = [...comments, ...(rawThreadReplies || [])];
      const parentComment = findCommentById(
        allComments,
        reply.parent_comment_id
      );
      if (parentComment) {
        setRepliedContent({
          content: parentComment.content || null,
          user_pfp: parentComment.commenter?.user_pfp || null,
          user_display_name:
            parentComment.commenter?.user_display_name || "Anonymous",
          user_name: parentComment.commenter?.user_name || "",
          has_attachment: !!parentComment.attachment,
          is_deleted: parentComment.is_deleted || false,
        });
      }
    }
  }, [reply, comments]);

  const getDisplayNameStyle = (): React.CSSProperties => {
    console.log(
      "🧩 [getDisplayNameStyle] Function called for reply:",
      reply.commenter
    );

    const style: React.CSSProperties = {};

    // Step 1: Check has_colored_name_effect
    if (reply.commenter?.has_colored_name_effect === false) {
      console.log("⛔ Skipping style — has_colored_name_effect is false");
      return style;
    }

    // Step 2: Check enable_name_effect
    if (reply.commenter?.enable_name_effect === false) {
      console.log("⛔ Skipping style — enable_name_effect is false");
      return style;
    }

    // Step 3: Apply name color if defined
    if (reply.commenter?.name_color) {
      style.color = reply.commenter.name_color;
      console.log("✅ Applied name color:", style.color);
    } else {
      console.log("ℹ️ No name_color set — using default (Tailwind)");
    }

    // Step 4: Apply glow effects if enabled

    if (reply.commenter?.glow_enabled && reply.commenter.glow_color) {
      const glowIntensity = "0 0 10px";
      style.textShadow = `${glowIntensity} ${reply.commenter.glow_color}, ${glowIntensity} ${reply.commenter.glow_color}`;
      // Step 5: Apply animation if valid
      if (
        reply.commenter.glow_animation &&
        reply.commenter.glow_animation !== "none"
      ) {
        if (reply.commenter.glow_animation === "pulse") {
          style.animation = `${reply.commenter.glow_animation}-glow 2s ease-in-out infinite`;
          console.log("💫 Applied glow animation:", style.animation);
        } else {
          console.log(
            "⚠️ Unknown glow_animation type:",
            reply.commenter.glow_animation
          );
        }
      } else {
        console.log("ℹ️ No glow animation applied.");
      }
    } else {
      console.log(
        "ℹ️ Glow disabled or no glow_color set — skipping glow styles."
      );
    }

    console.log("✅ Final computed style:", style);
    return style;
  };

  // Container for border line and hover
  const containerClassName = `border-l-2 ${dynamicBorderColor} relative group ${
    // MODIFIED: Replaced border-border
    isActive ? "comment-active-highlight" : ""
  }`;

  // FOR DOWNVOTE/UPVOTE POPUP
  // POPUP STATE
  const [currentType, setCurrentType] = useState<"up" | "down" | null>(null);
  const [popoverPosition, setPopoverPosition] = useState({ x: 0, y: 0 });
  const [isMobile, setIsMobile] = useState(false);

  // HOVER/INTENT STATE
  const isOverTriggerRef = useRef(false);
  const isOverPopoverRef = useRef(false);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  // LONG PRESS (mobile)
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);

  // FOR POPUP
  const [showVotersPopup, setShowVotersPopup] = useState(false);
  const [popupType, setPopupType] = useState<"upvote" | "downvote" | null>(
    null
  );

  useEffect(() => {
    setIsMobile(window.matchMedia("(hover: none)").matches);
    return () => {
      // cleanup timers
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
      if (longPressTimerRef.current)
        window.clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const OPEN_DELAY = 50; // Faster response (was 80ms)
  const CLOSE_DELAY = 150; // Slightly longer to prevent accidental closes
  const LONG_PRESS_MS = 400; // Slightly faster for mobile (was 450ms)

  const updatePositionFromEvent = (e: any) => {
    const rect = e.currentTarget.getBoundingClientRect();
    // Use bottom of button so popover appears directly above it
    setPopoverPosition({ x: rect.left + rect.width / 2, y: rect.bottom });
  };

  // ----- Desktop hover handlers -----
  const onTriggerEnter = (type: "up" | "down", e: any) => {
    if (isMobile) return;
    isOverTriggerRef.current = true;
    updatePositionFromEvent(e);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    openTimerRef.current = window.setTimeout(
      () => setCurrentType(type),
      OPEN_DELAY
    );
  };

  const onTriggerLeave = () => {
    if (isMobile) return;
    isOverTriggerRef.current = false;
    if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
    // close only if not over popover either
    closeTimerRef.current = window.setTimeout(() => {
      if (!isOverTriggerRef.current && !isOverPopoverRef.current)
        setCurrentType(null);
    }, CLOSE_DELAY);
  };

  const onPopoverEnter = () => {
    isOverPopoverRef.current = true;
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
  };

  const onPopoverLeave = () => {
    isOverPopoverRef.current = false;
    closeTimerRef.current = window.setTimeout(() => {
      if (!isOverTriggerRef.current && !isOverPopoverRef.current)
        setCurrentType(null);
    }, CLOSE_DELAY);
  };

  // ----- Mobile long-press vs tap (vote) -----
  const onTriggerPointerDown = (type: "up" | "down", e: any) => {
    if (!isMobile) return;
    longPressFiredRef.current = false;
    updatePositionFromEvent(e);
    if (longPressTimerRef.current)
      window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      setCurrentType(type); // open popover
    }, LONG_PRESS_MS);
  };

  const onTriggerPointerUp = (voteDirection: "up" | "down") => {
    if (!isMobile) return;
    if (longPressTimerRef.current)
      window.clearTimeout(longPressTimerRef.current);
    // If long-press did NOT fire -> it's a tap: do the vote
    if (!longPressFiredRef.current) {
      handleVote(voteDirection);
    }
    // If long-press fired, popover is open; don't vote.
  };

  const renderVoterPopover = (
    voters: any[] | undefined,
    type: "up" | "down"
  ) => (
    <AnimatePresence>
      {currentType === type && (
        <PopoverPortal>
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 6 }}
            transition={{ duration: 0.12 }}
            className="fixed z-[10000] bg-[var(--color-popover)]
                     text-[var(--color-popover-foreground)]
                     border-2 border-[var(--color-popover-border)]
                     rounded-xl shadow-2xl w-56 p-3
                     backdrop-blur-md"
            style={{
              top: `${popoverPosition.y}px`,
              left: `${popoverPosition.x}px`,
              transform: "translate(-50%, calc(-100% - 10px))",
            }}
            // keep open while hovering the popover (desktop)
            onPointerEnter={onPopoverEnter}
            onPointerLeave={onPopoverLeave}
          >
            {/* Title header */}
            <div className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-2 px-1">
              {type === "up" ? "Upvoters" : "Downvoters"}
            </div>
            
            <div className="flex flex-col gap-1.5">
              {voters?.length ? (
                voters.map((voter: any) => (
                  <a
                    key={voter.user_id}
                    href={`${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/${voter.user_name}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-[var(--color-popover-hover)] transition-all duration-150 hover:scale-[1.02]"
                  >
                    <img
                      src={voter.user_pfp}
                      alt={voter.user_display_name}
                      className="w-7 h-7 rounded-full object-cover flex-shrink-0 ring-1 ring-[var(--color-border)]"
                    />
                    <span className="truncate text-sm font-medium">
                      {voter.user_display_name}
                    </span>
                  </a>
                ))
              ) : (
                <span className="text-xs text-center text-[var(--color-text-secondary)] px-2 py-3">
                  No {type === "up" ? "upvoters" : "downvoters"} yet
                </span>
              )}
            </div>
            {(voters?.length || 0) >= 3 && (
              <div className="border-t border-[var(--color-popover-border)] mt-2 pt-2 text-center">
                <button
                  className="text-[var(--color-primary)] text-xs font-semibold cursor-pointer hover:underline w-full py-1.5 rounded-md hover:bg-[var(--color-popover-hover)] transition-colors"
                  onClick={() => {
                    setShowVotersPopup(true);
                    setPopupType(type === "up" ? "upvote" : "downvote");
                    setCurrentType(null); // HIDE the small 3-user popover
                  }}
                >
                  View all {voters?.length} {type === "up" ? "upvoters" : "downvoters"} →
                </button>
              </div>
            )}
          </motion.div>
        </PopoverPortal>
      )}
    </AnimatePresence>
  );

  return (
    // Outermost div: No padding/margin. Has border.
    <div id={id} className={containerClassName}>
      {editingId === reply.id ? (
        <Edit
          sectionId={sectionId}
          commentObj={reply}
          userData={userData}
          onCancelEdit={onCancelEdit}
          onSubmitEdit={() => setEditingId(null)}
          comments={comments}
          setComments={setComments}
          setErrorWhenSubmitting={setErrorWhenSubmitting}
          whichCommentError={whichCommentError}
          setWhichCommentError={setWhichCommentError}
          mentionableUsers={mentionableUsers}
          setMentionableUsers={setMentionableUsers}
          gifResults={gifResults}
          handleFetchGifs={handleFetchGifs}
          attachmentsDisabledGlobally={attachmentsDisabledGlobally}
          allowAttachments={allowAttachments}
        />
      ) : (
        <>
          <style jsx>{`
            @keyframes pulse-glow {
              0%,
              100% {
                text-shadow: 0 0 5px ${reply.commenter?.glow_color},
                  0 0 10px ${reply.commenter?.glow_color},
                  0 0 15px ${reply.commenter?.glow_color};
              }
              50% {
                text-shadow: 0 0 10px ${reply.commenter?.glow_color},
                  0 0 20px ${reply.commenter?.glow_color},
                  0 0 30px ${reply.commenter?.glow_color};
              }
            }
          `}</style>

          {/* Clickable area to toggle collapse */}
          <div
            className={`absolute -left-px top-0 w-1 h-full cursor-pointer ${dynamicHoverBgColor} transition-colors`} // MODIFIED
            onClick={toggleCollapse}
            title={isCollapsed ? "Expand thread" : "Collapse thread"}
          />

          {/* --- PERMANENTLY REMOVED 'pl-4' --- */}
          {/* Content starts immediately after the border line (respecting gap) */}
          <div
            className={`flex items-start gap-2 sm:gap-3 ${
              parentLevel <= 3 ? "pl-6" : parentLevel <= 10 ? "pl-1.5" : "pl-0"
              /* parentLevel <= 10 ? `pl-${Math.max(0, 8 - parentLevel)}` : "pl-0" */
            }`}
          >
            {/* --- END CHANGE --- */}

            {/* Main content area */}
            <div className="flex-1 min-w-0">
              {errorWhenSubmitting && Number(reply.id) === whichCommentError ? (
                <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded mb-2 text-sm flex items-start gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 mt-0.5 text-red-600 shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4m0 4h.01M4.93 4.93l14.14 14.14M1 12a11 11 0 1122 0 11 11 0 01-22 0z"
                    />
                  </svg>
                  <span>{errorWhenSubmitting}</span>
                </div>
              ) : null}
              {reply.replying_to &&
                (() => {
                  console.log("🧩 reply.replying_to:", reply.replying_to);
                  console.log("📦 repliedContent:", repliedContent);
                  return (
                    <div className="mb-2 flex items-center gap-2 p-2 bg-foreground/20 border-l-4 border-text-secondary/40 rounded-r-md">
                      {/* Small avatar */}
                      <div className="w-4 h-4 rounded-full bg-foreground-hover flex items-center justify-center flex-shrink-0">
                        {repliedContent?.user_pfp ? (
                          <Image
                            src={repliedContent.user_pfp}
                            alt="User Profile"
                            width={16}
                            height={16}
                            loading="lazy"
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          <span className="text-primary font-semibold text-xs">
                            ?
                          </span>
                        )}
                      </div>

                      {/* Name and truncated content */}
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <a
                          href={`${landing_page_url}/user/${repliedContent?.user_name}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline font-medium text-xs flex-shrink-0"
                        >
                          {repliedContent?.user_display_name || "Anonymous"}
                        </a>
                        <span className="text-text-secondary/80 text-xs truncate flex items-center gap-1">
                          {/* Show image icon if the original comment had an attachment */}
                          {repliedContent?.has_attachment && (
                            <svg
                              className="inline-block w-3.5 h-3.5 text-text-secondary/60 mr-0.5"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={2}
                              viewBox="0 0 24 24"
                              aria-label="Attachment"
                            >
                              <path d="M21 12.79V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6.21" />
                              <rect x="16" y="2" width="6" height="6" rx="1" />
                              <line x1="16" y1="8" x2="22" y2="2" />
                            </svg>
                          )}
                          {repliedContent?.is_deleted ? (
                            "Original comment has been deleted."
                          ) : repliedContent?.content ? (
                            <span
                              className="text-text-secondary/80 text-xs truncate flex items-center gap-1"
                              dangerouslySetInnerHTML={{
                                __html:
                                  formatRepliedContent(
                                    repliedContent?.content
                                  ) || "",
                              }}
                            />
                          ) : null}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              {/* Mobile "Replying to" text - BELOW the quoted content - REMOVED */}
              {/* Header */}
              {/* Add relative positioning context for the absolute button */}
              <div className="flex items-center gap-1 sm:gap-2 mb-1">
                {" "}
                {/* This is the parent of Avatar and Name/Timestamp column */}
                {/* --- AVATAR WRAPPER --- */}
                <div
                  ref={avatarWrapperRef}
                  className="relative flex-shrink-0"
                  onMouseEnter={handleMouseEnter}
                  onMouseLeave={handleMouseLeave}
                  onClick={handleClick}
                  style={{
                    cursor: isTouchDevice ? "pointer" : "default",
                    pointerEvents: "auto",
                  }}
                >
                  {/* Avatar */}
                  <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-foreground-hover flex items-center justify-center">
                    {reply.commenter?.user_pfp ? (
                      <Image
                        src={reply.commenter.user_pfp}
                        alt="User Profile"
                        width={40}
                        height={40}
                        loading="lazy"
                        className="w-full h-full rounded-full object-cover"
                      />
                    ) : (
                      <span className="text-primary font-semibold text-sm sm:text-base">
                        ??
                      </span>
                    )}
                  </div>
                  {/* --- PROFILE POPOUT (Conditional Rendering) --- */}
                  {isPopoutVisible &&
                    reply.commenter &&
                    (() => {
                      const userData = {
                        userId: reply.commenter.user_id || "",
                        userName: reply.commenter.user_name || "",
                        userDisplayName: reply.commenter.user_display_name,
                        userPfp: reply.commenter.user_pfp,
                        userBio: reply.commenter.user_bio,
                        has_colored_name_effect:
                          reply.commenter.has_colored_name_effect,
                        enable_name_effect: reply.commenter.enable_name_effect,
                        name_color: reply.commenter.name_color,
                        glow_enabled: reply.commenter.glow_enabled,
                        glow_color: reply.commenter.glow_color,
                        has_verified: true,
                        left_comments_before_verification: 3,
                        verification_limit_expires_on: "",
                      };

                      return (
                        <ProfilePopout
                          userData={userData}
                          avatarRect={avatarRect}
                          onMouseEnter={clearHideTimeout}
                          onMouseLeave={startHideTimeout}
                          isVisible={isPopoutVisible}
                        />
                      );
                    })()}
                </div>
                {/* --- END AVATAR WRAPPER --- */}
                {/* --- SHI FOR REPLIES ON TOP --- */}
                {/* Name/Timestamp Column */}
                <div className="flex flex-col flex-1 min-w-0">
                  {/* First line: Name and (conditional inline) Replying To */}
                  <div className="flex flex-wrap items-center gap-1 relative">
                    <span className="font-semibold text-text-primary text-sm sm:text-base flex items-center flex-wrap">
                      <span style={getDisplayNameStyle()}>
                        {reply.commenter?.user_display_name || "Anonymous"}
                      </span>
                      {mods.includes(reply.commenter?.user_id || "") &&
                        reply.commenter?.user_display_name && (
                          <span className="ml-1.5 sm:ml-2 inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0 sm:py-0.5 text-xs font-medium text-primary-foreground bg-primary rounded-full">
                            <RiShieldStarLine className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            <span className="hidden sm:inline">Moderator</span>
                            <span className="sm:hidden">Mod</span>
                          </span>
                        )}
                      {reply.commenter?.bans?.length !== undefined &&
                        reply.commenter?.bans?.length > 0 &&
                        reply.commenter?.user_display_name && (
                          <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-danger-text bg-danger rounded-full">
                            <RiForbid2Line className="h-3.5 w-3.5" />
                            Banned
                          </span>
                        )}
                    </span>

                    {/* INLINE "REPLYING TO" - VISIBLE ON DESKTOP (>=550px) - REMOVED */}

                    {/* COLLAPSE BUTTON - MOVED HERE TO THE NAME ROW */}
                    <button
                      className="ml-auto text-text-secondary/80 hover:text-gray-600 rounded p-0.5 hover:bg-foreground-hover flex-shrink-0"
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
                        </svg>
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
                        </svg>
                      )}
                    </button>
                  </div>

                  {/* Second line: Timestamp */}
                  <div className="flex items-center flex-wrap gap-x-1.5 text-xs sm:text-sm text-text-secondary mt-0.5">
                    <span>{reply.timestamp || "timestamp"}</span>
                    {reply.is_edited ? (
                      <>
                        <span
                          className="text-text-secondary/70"
                          aria-hidden="true"
                        >
                          •
                        </span>
                        <span>Edited</span>
                      </>
                    ) : null}
                  </div>
                </div>{" "}
                {/* End of Name/Timestamp Column */}
                {/* Collapse Button - Moved here and positioned absolutely */}
              </div>{" "}
              {/* End of Header */}
              {/* Collapsable area */}
              <motion.div
                initial={false}
                animate={{
                  height: isCollapsed ? 0 : "auto",
                  opacity: isCollapsed ? 0 : 1,
                  marginTop: isCollapsed ? "0px" : "4px",
                }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className="overflow-hidden pb-1"
              >
                <div className="pl-9 sm:pl-12">
                  {/* Reply Text */}
                  {reply.content ? (
                    <MarkdownRenderer content={reply.content} />
                  ) : reply.is_deleted === true && !reply.attachment ? (
                    <div className="text-red-400 italic pb-2">
                      This comment has been deleted.
                    </div>
                  ) : null}
                  {/* Render the image if it exists */}
                  {reply.attachment && (
                    <div className="mt-4 pb-2 relative max-w-full max-h-64 inline-block overflow-hidden rounded-lg">
                      {/* Spoiler Overlay */}
                      {reply.attachment_is_spoiler &&
                        !isSpoilerRevealed && ( // Conditionally render based on state
                          <motion.div
                            initial={{ opacity: 1 }}
                            animate={{ opacity: isSpoilerRevealed ? 0 : 1 }}
                            transition={{ duration: 0.3 }}
                            className="absolute inset-0 rounded-lg shadow-md bg-black/70 backdrop-blur-md flex items-center justify-center cursor-pointer z-10"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsSpoilerRevealed(true);
                            }}
                            style={{
                              pointerEvents: isSpoilerRevealed
                                ? "none"
                                : "auto",
                            }}
                          >
                            <div className="text-center p-4 flex flex-col items-center">
                              <RiEyeCloseLine className="text-white w-8 h-8 mb-2" />
                              <span className="text-white font-semibold text-lg sm:text-xl block">
                                Spoiler
                              </span>
                              <span className="text-gray-300 text-sm sm:text-base mt-1 block">
                                Click to reveal
                              </span>
                            </div>
                          </motion.div>
                        )}
                      {/* Image */}
                      <Image
                        src={reply.attachment}
                        alt="Attachment"
                        width={256}
                        height={256}
                        loading="lazy"
                        className={`block max-w-full max-h-64 rounded-lg shadow-md transition-filter duration-300 ${
                          reply.attachment_is_spoiler && !isSpoilerRevealed
                            ? "blur-sm scale-105"
                            : "blur-0 scale-100"
                        } ${
                          // Add cursor pointer if not spoiler OR if spoiler is revealed
                          !reply.attachment_is_spoiler || isSpoilerRevealed
                            ? "cursor-pointer"
                            : ""
                        }`}
                        style={{
                          objectFit: "contain",
                        }}
                        // Allow opening if not spoiler OR if spoiler is revealed
                        onClick={() => {
                          if (
                            reply.attachment &&
                            (!reply.attachment_is_spoiler || isSpoilerRevealed)
                          ) {
                            openImageModal(reply.attachment);
                          }
                        }}
                      />
                    </div>
                  )}
                </div>
                <div className="sm:pl-10 -mt-1.5">
                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-2 text-xs sm:text-sm">
                    {/* Voting */}
                    <div className="flex items-center gap-0 pl-6.5 sm:pl-0 group">
                      {/* Upvote */}
                      <div
                        className="relative"
                        onPointerEnter={(e) => onTriggerEnter("up", e)}
                        onPointerLeave={onTriggerLeave}
                        onPointerDown={(e) => onTriggerPointerDown("up", e)}
                        onPointerUp={() => onTriggerPointerUp("up")}
                        title={isMobile ? "Tap to vote, long press to see voters" : "Hover to see voters"}
                      >
                        <button
                          // Desktop click still votes normally
                          onClick={() => !isMobile && handleVote("up")}
                          className={`p-1.5 hover:bg-[var(--color-foreground-hover)] rounded-md transition-all duration-150 hover:scale-110 active:scale-95 ${
                            reply.upvoted
                              ? "text-orange-500"
                              : "text-[var(--color-text-secondary)]/70 hover:text-[var(--color-text-secondary)]"
                          }`}
                          aria-label="Upvote"
                          disabled={allowUpvoting === false}
                        >
                          <svg
                            className="w-4.5 h-4.5"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                          >
                            <path d="M12 4l8 8h-6v8h-4v-8H4l8-8z" />
                          </svg>
                        </button>
                        {renderVoterPopover(reply.upvoters, "up")}
                      </div>

                      {/* Score */}
                      <span
                        className={`font-medium text-xs w-6 text-center transition-colors ${
                          reply.upvoted
                            ? "text-orange-500"
                            : reply.downvoted
                            ? "text-[var(--color-primary)]"
                            : "text-[var(--color-text-secondary)]"
                        }`}
                      >
                        {reply.relevance}
                      </span>

                      {/* Downvote */}
                      <div
                        className="relative"
                        onPointerEnter={(e) => onTriggerEnter("down", e)}
                        onPointerLeave={onTriggerLeave}
                        onPointerDown={(e) => onTriggerPointerDown("down", e)}
                        onPointerUp={() => onTriggerPointerUp("down")}
                        title={isMobile ? "Tap to vote, long press to see voters" : "Hover to see voters"}
                      >
                        <button
                          onClick={() => !isMobile && handleVote("down")}
                          className={`p-1.5 hover:bg-[var(--color-foreground-hover)] rounded-md transition-all duration-150 hover:scale-110 active:scale-95 ${
                            reply.downvoted
                              ? "text-[var(--color-primary)]"
                              : "text-[var(--color-text-secondary)]/70 hover:text-[var(--color-text-secondary)]"
                          }`}
                          aria-label="Downvote"
                          disabled={allowUpvoting === false}
                        >
                          <svg
                            className="w-4.5 h-4.5"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                          >
                            <path d="M12 20l-8-8h6V4h4v8h6l-8 8z" />
                          </svg>
                        </button>
                        {renderVoterPopover(reply.downvoters, "down")}
                      </div>
                    </div>
                    {/* Reply/Share */}
                    {userData?.isBanned ||
                    (isCommentSectionLocked &&
                      !userData?.isModerator) ? null : (
                      <button
                        className="flex items-center gap-1 text-text-secondary hover:text-primary transition-colors font-medium group focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-1 focus:ring-offset-background p-1 rounded-md hover:bg-foreground-hover" // Applied new styles
                        onClick={() => setReplyingTo(reply.id)}
                        aria-label="Reply to this comment" // Added aria-label
                        disabled={
                          canPostCommentsBecauseOfAccountAgeRequirement !== true
                        }
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className="h-4 w-4 group-hover:text-primary transition-colors" // Icon size and color
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth={2}
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6"
                          />
                        </svg>
                        <span>Reply</span>
                      </button>
                    )}
                    <CommentActions
                      commentId={reply.id}
                      commentObj={reply}
                      setEditingId={setEditingId}
                      userData={userData}
                      setComments={setComments}
                      comments={comments}
                      setPinnedComment={setPinnedComment}
                      isCommentSectionLocked={isCommentSectionLocked}
                      mods={mods}
                    />
                  </div>
                </div>
                {replyingTo === reply.id && (
                  <div className={`mt-4`}>
                    <ReplyForm
                      commentId={reply.id}
                      onSubmit={(text) => onReplySubmit(text, reply.id)}
                      onCancel={() => setReplyingTo(null)}
                      insertFormat={insertFormat}
                      userData={userData}
                      mentionableUsers={mentionableUsers}
                      setMentionableUsers={setMentionableUsers}
                      gifResults={gifResults}
                      handleFetchGifs={handleFetchGifs}
                      attachmentsDisabledGlobally={attachmentsDisabledGlobally}
                      allowAttachments={allowAttachments}
                    />
                  </div>
                )}

                {/* Nested Replies */}
                {!isCollapsed &&
                  reply.replies &&
                  reply.replies.length > 0 &&
                  renderReplies && (
                    <div className="mt-4">
                      {/* Still need to pass level + 1 for recursive logic */}
                      {renderReplies(reply.replies, parentLevel + 1)}
                    </div>
                  )}
              </motion.div>
            </div>
          </div>
        </>
      )}
      {showVotersPopup && popupType && (
        <VotersPopup
          commentId={reply.id}
          type={popupType}
          onClose={() => {
            setShowVotersPopup(false);
            setPopupType(null);
          }}
        />
      )}
    </div>
  );
};

export const Reply = React.memo(ReplyComponent);
