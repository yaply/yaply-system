import { motion, AnimatePresence } from "framer-motion";
import React, { useState, useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import { Comment as CommentType, UserData, GifResult } from "../types";
import { CommentActions } from "./CommentActions";
import { Reply } from "./Reply";
import { ReplyForm } from "./ReplyForm";
import { useKeyboardShortcuts } from "../hooks/useKeyboardShortcuts";
import { MarkdownRenderer } from "./MarkdownRenderer";
import {
  RiEyeCloseLine,
  RiShieldStarLine,
  RiForbid2Line,
} from "react-icons/ri";
import Edit from "./Edit";
import { ProfilePopout } from "./ProfilePopout";
import { sanitizeComment } from "../hooks/useSanitizeComment";
import { PopoverPortal } from "./PopoverPortal";
import VotersPopup from "./VotersPopup";

interface CommentProps {
  comment: CommentType;
  replyingTo: number | null;
  setReplyingTo: (id: number | null) => void;
  onReplySubmit: (text: string, parentId: number | null) => void;
  insertFormat: (format: string, parentId?: number | null) => void;
  timestamp: string;
  onVote: (commentId: number, voteType: "up" | "down" | null) => void;
  currentVote?: "up" | "down" | null;
  votes?: Record<number, "up" | "down" | null>;
  isAuthor?: boolean;
  index?: number;
  totalComments?: number;
  onNavigateComment?: (index: number) => void;
  id: string;
  isActive?: boolean;
  commentSectionId: string;
  sortKey?: string; // Add this prop to identify the current sort method
  userData: UserData | null;
  setHasAttachmentMainComment: (value: boolean) => void;
  hasAttachmentMainComment: boolean;
  openImageModal: (imageUrl: string) => void;
  errorWhenSubmitting?: string | null;
  editingId: number | null;
  setEditingId: (value: number | null) => void;
  comments: CommentType[];
  setComments: (value: CommentType[]) => void;
  setErrorWhenSubmitting: (value: string | null) => void;
  whichCommentError: number | null;
  setWhichCommentError: (value: number | null) => void;
  setPinnedComment: (value: CommentType | null) => void;
  mods: string[];
  mentionableUsers: string[];
  setMentionableUsers: (value: string[]) => void;
  setCommentsFromThread: (value: CommentType[]) => void;
  isCommentSectionLocked: boolean;
  // GIF-related props
  gifResults: GifResult[];
  handleFetchGifs: (query: string) => Promise<void>;
  canPostCommentsBecauseOfAccountAgeRequirement?: boolean | null;
  allowAttachments: boolean;
  allowUpvoting: boolean;
  attachmentsDisabledGlobally: boolean;
}

const CommentComponent = ({
  comment,
  replyingTo,
  setReplyingTo,
  onReplySubmit,
  insertFormat,
  timestamp,
  onVote,
  votes = {}, // eslint-disable-line @typescript-eslint/no-unused-vars
  isAuthor = false,
  index,
  totalComments,
  onNavigateComment,
  id,
  isActive = false,
  commentSectionId,
  sortKey,
  userData,
  openImageModal,
  errorWhenSubmitting,
  editingId,
  setEditingId,
  comments,
  setComments,
  setErrorWhenSubmitting,
  whichCommentError,
  setWhichCommentError,
  setPinnedComment,
  mods,
  mentionableUsers,
  setMentionableUsers,
  setCommentsFromThread,
  isCommentSectionLocked,
  gifResults,
  handleFetchGifs,
  canPostCommentsBecauseOfAccountAgeRequirement,
  allowAttachments,
  allowUpvoting,
  attachmentsDisabledGlobally,
}: CommentProps) => {
  const [isSpoilerRevealed, setIsSpoilerRevealed] = useState(false);
  const [activeReply, setActiveReply] = useState<CommentType | null>(null);
  const [currentReplyIndex, setCurrentReplyIndex] = useState<number>(-1);
  const [navigatingReplies, setNavigatingReplies] = useState<boolean>(false);
  const [isKeyboardNavigating, setIsKeyboardNavigating] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isEditing, setIsEditing] = useState(false); // Add this state
  const [collapsedReplies, setCollapsedReplies] = useState<
    Record<string | number, boolean>
  >({});
  const [focusedThread, setFocusedThread] = useState<{
    replies: CommentType[];
    parentId: number;
    level: number;
  } | null>(null);

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

  const allVisibleReplies = useMemo(() => {
    const flattenReplies = (replies: CommentType[]): CommentType[] => {
      return replies.reduce((acc: CommentType[], reply) => {
        if (collapsedReplies[reply.id]) {
          return [...acc, reply]; // Only include the collapsed reply itself
        }
        return [...acc, reply, ...flattenReplies(reply.replies)];
      }, []);
    };

    return flattenReplies(comment.replies);
  }, [comment.replies, collapsedReplies]);

  // Handle reply navigation
  const handleNextReply = () => {
    // Determine the correct source of replies to navigate
    const sourceReplies = focusedThread
      ? focusedThread.replies
      : allVisibleReplies; // <-- Use focusedThread.replies if available

    if (!sourceReplies.length) return;
    setNavigatingReplies(true);

    let nextIndex;
    if (currentReplyIndex === -1) {
      nextIndex = 0;
    } else if (currentReplyIndex < sourceReplies.length - 1) {
      // <-- Use sourceReplies.length
      nextIndex = currentReplyIndex + 1;
    } else {
      nextIndex = 0;
    }

    setCurrentReplyIndex(nextIndex);
    setActiveReply(sourceReplies[nextIndex]); // <-- Use sourceReplies

    setTimeout(() => setNavigatingReplies(false), 600);
  };

  const handlePrevReply = () => {
    // Determine the correct source of replies to navigate
    const sourceReplies = focusedThread
      ? focusedThread.replies
      : allVisibleReplies; // <-- Use focusedThread.replies if available

    if (!sourceReplies.length) return;
    setNavigatingReplies(true);

    let prevIndex;
    if (currentReplyIndex === -1) {
      prevIndex = sourceReplies.length - 1; // <-- Use sourceReplies.length
    } else if (currentReplyIndex > 0) {
      prevIndex = currentReplyIndex - 1;
    } else {
      prevIndex = sourceReplies.length - 1; // <-- Use sourceReplies.length
    }

    setCurrentReplyIndex(prevIndex);
    setActiveReply(sourceReplies[prevIndex]); // <-- Use sourceReplies

    setTimeout(() => setNavigatingReplies(false), 600);
  };

  const handleReplyAction = () => {
    if (activeReply) {
      setReplyingTo(activeReply.id);
    } else if (isActive) {
      setReplyingTo(comment.id);
    }
  };

  const handleCollapseAction = () => {
    if (activeReply) {
      toggleReplyCollapse(activeReply.id);
    } else if (isActive) {
      setIsCollapsed(!isCollapsed);
    }
  };

  const handleCancelAction = () => {
    if (isEditing) {
      setIsEditing(false);
    }
    if (
      replyingTo === comment.id ||
      (activeReply && replyingTo === activeReply.id)
    ) {
      setReplyingTo(null);
    }
  };

  const [isPopoutVisible, setIsPopoutVisible] = useState(false); // Renamed state
  const [avatarRect, setAvatarRect] = useState<DOMRect | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState(false); // State for touch detection
  const hideTimeoutRef = useRef<NodeJS.Timeout | null>(null); // Renamed ref
  const avatarWrapperRef = useRef<HTMLDivElement>(null);

  // --- Detect Touch Device on Mount ---
  useEffect(() => {
    // Basic check, consider more robust methods if needed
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
    if (isTouchDevice) return; // Ignore on touch devices
    clearHideTimeout();
    const currentRect =
      avatarWrapperRef.current?.getBoundingClientRect() || null;
    if (currentRect) {
      setAvatarRect(currentRect);
      setIsPopoutVisible(true);
    } else {
      console.error("Comment Avatar ref not available on mouse enter");
    }
  };

  const handleMouseLeave = () => {
    if (isTouchDevice) return; // Ignore on touch devices
    startHideTimeout();
  };

  // --- Mobile Click/Tap Logic ---
  const handleClick = () => {
    if (!isTouchDevice) return; // Ignore on non-touch devices

    const currentRect =
      avatarWrapperRef.current?.getBoundingClientRect() || null;
    if (currentRect) {
      setAvatarRect(currentRect); // Set rect needed for positioning
      setIsPopoutVisible((prev) => !prev); // Toggle visibility
    } else {
      console.error("Comment Avatar ref not available on click");
    }
  };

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

  // --- Effect for Click Outside (Mobile Only) ---
  useEffect(() => {
    if (!isPopoutVisible || !isTouchDevice) {
      return; // Only run if popout is visible on a touch device
    }

    const handleClickOutside = (event: MouseEvent) => {
      // If click is outside the avatar wrapper, hide the popout
      if (
        avatarWrapperRef.current &&
        !avatarWrapperRef.current.contains(event.target as Node)
      ) {
        setIsPopoutVisible(false);
      }
    };

    // Use mousedown to catch the event before potential clicks inside the popout portal
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isPopoutVisible, isTouchDevice]); // Dependencies

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      clearHideTimeout();
    };
  }, []);

  // Scroll active reply into view
  useEffect(() => {
    if (navigatingReplies && currentReplyIndex >= 0) {
      const activeReply = allVisibleReplies[currentReplyIndex];
      if (activeReply) {
        const replyElement = document.getElementById(`reply-${activeReply.id}`);
        if (replyElement) {
          replyElement.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
        }
      }
    }
  }, [currentReplyIndex, navigatingReplies, allVisibleReplies]);

  const handleNextComment = () => {
    if (
      typeof index === "number" &&
      typeof totalComments === "number" &&
      onNavigateComment
    ) {
      if (index < totalComments - 1) {
        // Set keyboard navigating immediately for better feedback
        setIsKeyboardNavigating(false); // Reset first to ensure animation triggers again

        // Small delay to ensure the state change registers
        setTimeout(() => {
          setIsKeyboardNavigating(true);
          onNavigateComment(index + 1);

          // Auto-reset after animation completes
          setTimeout(() => setIsKeyboardNavigating(false), 2000);
        }, 10);
      }
    }
  };

  const handlePrevComment = () => {
    if (typeof index === "number" && onNavigateComment) {
      if (index > 0) {
        // Set keyboard navigating immediately for better feedback
        setIsKeyboardNavigating(false); // Reset first to ensure animation triggers again

        // Small delay to ensure the state change registers
        setTimeout(() => {
          setIsKeyboardNavigating(true);
          onNavigateComment(index - 1);

          // Auto-reset after animation completes
          setTimeout(() => setIsKeyboardNavigating(false), 2000);
        }, 10);
      }
    }
  };

  useEffect(() => {
    // When a comment becomes active through keyboard navigation, scroll it into view
    if (isActive && isKeyboardNavigating) {
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({
          behavior: "smooth",
          block: "center", // Centers the element in the viewport
        });
      }
    }
  }, [isActive, isKeyboardNavigating, id]);

  useEffect(() => {
    if (isActive) {
      // When comment becomes active, ensure no reply is selected initially.
      // Let 'n' or 'p' handle the first selection.
      // We might not even need this block if the !isActive block handles reset.
      // Let's rely on the !isActive block for reset for simplicity.
    } else {
      // When comment becomes inactive, reset reply focus.
      setActiveReply(null);
      setCurrentReplyIndex(-1);
      setNavigatingReplies(false); // Also reset this flag if needed
    }
  }, [isActive]);

  useKeyboardShortcuts({
    // Keep these as they depend on the main comment's active state from parent
    onNextComment: handleNextComment,
    onPrevComment: handlePrevComment,
    onEdit: isActive && isAuthor ? () => setIsEditing(true) : undefined,

    // These actions should work if EITHER the main comment OR the focused thread is active
    onReply: isActive || !!focusedThread ? handleReplyAction : undefined,
    onCollapse: isActive || !!focusedThread ? handleCollapseAction : undefined,
    onCancel: handleCancelAction, // Cancel might need refinement depending on context

    // Reply navigation specific to the current view (main or focused)
    onNextReply: isActive || !!focusedThread ? handleNextReply : undefined,
    onPrevReply: isActive || !!focusedThread ? handlePrevReply : undefined,
    hasReplies: !!(focusedThread
      ? focusedThread.replies.length
      : comment.replies.length), // Check appropriate list length

    isEditing,
    // Update isReplying logic slightly if needed for focused thread parent
    isReplying: !!(
      replyingTo === comment.id ||
      (activeReply && replyingTo === activeReply.id) ||
      (focusedThread && replyingTo === focusedThread.parentId)
    ),
    isAuthor, // isAuthor likely only applies to the main comment

    // Pass the necessary state for the hook's listener attachment logic (see step 4)
    isActive: isActive,
    isFocusedThread: !!focusedThread,
  });

  const react = (voteType: "up" | "down", commentId: string | number) => {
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
        }),
      }
    );
  };

  const handleVote = (voteType: "up" | "down") => {
    if (!userData) return; // Ensure userData is available

    console.log("Vote type: " + voteType);
    const currentVoteText = comment.upvoted
      ? "up"
      : comment.downvoted
      ? "down"
      : null;
    // If clicking the same vote type, treat as removing the vote
    if (currentVoteText === voteType) {
      onVote(comment.id, null);
      react(voteType, comment.id);

      if (voteType === "up") {
        console.log("Vote type is UP and user wants to remove their vote.");
        comment.relevance -= 1;
        comment.upvoted = false;
      } else {
        comment.relevance += 1;
        comment.downvoted = false;
      }
    } else {
      onVote(comment.id, voteType);
      react(voteType, comment.id);

      if (!currentVoteText) {
        if (voteType === "up") {
          comment.relevance += 1;
          comment.upvoted = true;
        } else {
          comment.relevance -= 1;
          comment.downvoted = true;
        }
      } else {
        if (voteType === "up") {
          comment.relevance += 2;
          comment.upvoted = true;
          comment.downvoted = false;
        } else {
          comment.relevance -= 2;
          comment.downvoted = true;
          comment.upvoted = false;
        }
      }
    }
  };

  const handleBackToComments = () => {
    // *** RESET STATE WHEN EXITING FOCUSED MODE ***
    setCurrentReplyIndex(-1);
    setActiveReply(null);
    setNavigatingReplies(false); // Also reset temporary flag
    // *** END RESET ***
    setTimeout(() => {
      setFocusedThread(null);
    }, 50); // Keep your timeout if needed for animation
  };

  const toggleReplyCollapse = (replyId: number) => {
    setCollapsedReplies((prev) => ({
      ...prev,
      [replyId]: !prev[replyId],
    }));
  };

  useEffect(() => {
    if (focusedThread && comment.replies) {
      const findRepliesForThread = (replies: CommentType[]): CommentType[] => {
        for (const reply of replies) {
          if (reply.id === focusedThread.parentId) {
            return reply.replies;
          }
          const found = findRepliesForThread(reply.replies);
          if (found.length) return found;
        }
        return [];
      };

      const updatedReplies = findRepliesForThread(comment.replies);
      // Only update if replies actually changed
      if (
        updatedReplies.length &&
        JSON.stringify(updatedReplies) !== JSON.stringify(focusedThread.replies)
      ) {
        setFocusedThread((prev) => ({
          ...prev!,
          replies: updatedReplies,
        }));
      }
    }
  }, [comment.replies, focusedThread]);

  // Helper function to format timestamp based on time difference
  function formatTimestamp(unixTimestamp: number) {
    console.log("Format Timestamp was ran.");
    const now: Date = new Date(); // Ensure 'now' is a Date object
    const commentDate: Date = new Date(unixTimestamp * 1000); // Convert Unix timestamp to Date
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

  function buildCommentTree(comments: CommentType[]): CommentType[] {
    // Initialize map with comment IDs
    const map = new Map<number, CommentType>();

    // Initialize map with comment IDs
    comments.forEach((comment) => {
      // Convert commented_time to Unix timestamp (milliseconds)
      const unixTimestamp = String(
        Math.floor(Date.parse(comment.commented_time) / 1000)
      ); // Convert to seconds

      let upvoted: boolean = false;
      let downvoted: boolean = false;
      if (
        (comment.upvoters ?? []).some((u) => u.user_id === userData?.userId)
      ) {
        upvoted = true;
      }

      if (
        (comment.downvoters ?? []).some((u) => u.user_id === userData?.userId)
      ) {
        downvoted = true;
      }

      // Initialize each comment with the necessary properties
      map.set(comment.id, {
        ...comment,
        content: comment.content ? sanitizeComment(comment.content) : null,
        commented_time: unixTimestamp, // Convert to Unix timestamp
        replies: [],
        upvoted,
        downvoted,
        upvoters: comment.upvoters,
        downvoters: comment.downvoters,
      });

      // build mentionable users
      let shouldAdd: boolean = true;
      mentionableUsers.forEach((user) => {
        if (
          comment.commenter &&
          comment.commenter?.user_id &&
          user.endsWith(comment.commenter?.user_id)
        ) {
          shouldAdd = false;
        }
      });

      if (shouldAdd && comment.commenter) {
        mentionableUsers.push(
          `${comment.commenter?.user_display_name}:::${comment.commenter?.user_name}:::${comment.commenter?.user_pfp}:::${comment.commenter?.user_id}`
        );
      }
    });

    comments.forEach((comment) => {
      // now format mentions correctly
      // in comment.content, find every @mention, and take its value (after the @)
      // that will be the username, now what we need to do is check if username is in mentionableUsers
      // the format of mentionableUsers is string[] containing `${comment.commenter?.user_display_name}:::${comment.commenter?.user_name}:::${comment.commenter?.user_pfp}:::${comment.commenter?.user_id}`
      // so split it by ::: and check if the second element is equal to the username
      // if it is, then we replace it with an <a> tag, showing users display name instead, and a href that goes to (in new tab) `/u/${comment.commenter?.user_name}`
      if (comment.content) {
        console.log("Comment has content");
        const mentionRegex = /@(\w+)/g;
        const updatedContent = comment.content.replace(
          mentionRegex,
          (match, username) => {
            console.log("Looping through each mention match:", match); // Debugging line
            const user = mentionableUsers.find((user) => {
              const [, userName] = user.split(":::");
              return userName === username;
            });

            if (user) {
              console.log("Found user:", user); // Debugging line
              const [displayName, userName, , UUID] = user.split(":::");
              if (comment.mentions) comment.mentions.push(UUID);
              // Add the UUID to the mentions array
              else comment.mentions = [UUID]; // Initialize the mentions array if it doesn't exist
              return `<a href="${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/user/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
            }

            return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`; // If no match, keep the original mention
          }
        );

        // Update the map with the new content
        const commentInMap = map.get(comment.id);
        if (commentInMap) {
          commentInMap.content = updatedContent;
          map.set(comment.id, commentInMap); // Optional since the object is mutated, but safe
        }
      }

      console.log("After replacing content: ", comment.content);
    });

    const result: CommentType[] = [];

    comments.forEach((comment) => {
      console.log("Processing comment:", comment); // Debugging line
      if (
        comment.parent_comment_id !== null &&
        comment.parent_comment_id !== undefined
      ) {
        const parent = map.get(comment.parent_comment_id);
        if (parent) {
          console.log("Adding to parent replies:", parent); // Debugging line
          parent.replies.push(map.get(comment.id) as CommentType);
        } else {
          console.log(
            "Parent not found, treating as top-level comment:",
            comment
          ); // Debugging line
          result.push(map.get(comment.id) as CommentType);
        }
      } else {
        // This is a top-level comment (no parent)
        console.log("Adding top-level comment:", comment); // Debugging line
        result.push(map.get(comment.id) as CommentType);
      }
    });

    console.log("Final comment tree:", result); // Debugging line
    return result;
  }

  const [tempThreadComments, setTempThreadComments] = useState<
    CommentType[] | undefined
  >(undefined);

  // This function is responsible for fetching comments under threads.
  const fetchMoreReplies = async (parentId: number) => {
    const response = await fetch(
      `${backendUrl}/api/comments/get_comments?comment_section_id=${encodeURIComponent(
        commentSectionId
      )}&parent_comment_id=${parentId}&sort=${sortKey}`
    );
    const data = await response.json();

    let formatted_replies = buildCommentTree(data.data.comments);
    setCommentsFromThread(data.data.comments);
    setTempThreadComments(data.data.comments);

    // Find any locally added replies that might not be in the API response yet
    if (comment.replies) {
      const findLocalRepliesForParent = (
        replies: CommentType[],
        targetParentId: number
      ): CommentType[] => {
        // Check direct replies to this parent
        let localReplies: CommentType[] = [];

        for (const reply of replies) {
          // If this reply is a direct child of the target parent
          if (reply.parent_comment_id === targetParentId) {
            // Check if this reply already exists in formatted_replies
            const alreadyExists = formatted_replies.some(
              (r) => r.id === reply.id
            );
            if (!alreadyExists) {
              localReplies.push(reply);
            }
          }

          // Also check replies of this reply in case they're nested
          const nestedLocalReplies = findLocalRepliesForParent(
            reply.replies,
            targetParentId
          );
          localReplies = [...localReplies, ...nestedLocalReplies];
        }

        return localReplies;
      };

      // Find local replies for this parent
      const localReplies = findLocalRepliesForParent(comment.replies, parentId);

      // Merge with the formatted_replies from the API
      if (localReplies.length > 0) {
        formatted_replies = [...formatted_replies, ...localReplies];

        // Sort replies by timestamp to ensure proper order
        formatted_replies.sort((a, b) => {
          // If using sortKey, respect the sort order
          if (sortKey === "newest") {
            return Number(b.commented_time) - Number(a.commented_time);
          } else {
            return Number(a.commented_time) - Number(b.commented_time);
          }
        });
      }
    }

    console.log(formatted_replies);
    if (data.status === "success") {
      // *** RESET STATE WHEN ENTERING FOCUSED MODE ***
      setCurrentReplyIndex(-1);
      setActiveReply(null);
      setNavigatingReplies(false); // Also reset temporary flag
      // *** END RESET ***

      // Format the timestamp
      console.log(formatted_replies);
      const updateTimestampsRecursively = (comments: CommentType[]) => {
        comments.forEach((comment) => {
          comment.timestamp = formatTimestamp(
            parseInt(comment.commented_time, 10)
          );
          if (comment.replies.length > 0) {
            updateTimestampsRecursively(comment.replies);
          }
        });
      };

      updateTimestampsRecursively(formatted_replies);

      setFocusedThread({
        replies: formatted_replies,
        parentId: parentId,
        level: 0,
      });
    } else {
      console.error("Failed to fetch replies:", data.message);
    }
  };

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
      {currentType === type && !isMobile && (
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

  // handle formatting mentions back after user clicks edit -> cancel
  const onCancelEdit = () => {
    console.log("Cancelling edit...");
    setEditingId(null);
    console.log(editingId);
    if (comment.content) {
      console.log("Comment has content");
      const mentionRegex = /@([\w-]+)/g;
      comment.content = comment.content.replace(
        mentionRegex,
        (match, username) => {
          console.log("Looping through each mention match:", match); // Debugging line
          const user = mentionableUsers.find((user) => {
            const [, userName] = user.split(":::");
            return userName === username;
          });

          if (user) {
            console.log("Found user:", user); // Debugging line
            const [displayName, userName, , UUID] = user.split(":::");
            if (comment.mentions)
              comment.mentions.push(UUID); // Add the UUID to the mentions array
            else comment.mentions = [UUID]; // Initialize the mentions array if it doesn't exist
            return `<a href="/user/${userName}" target="_blank" rel="noopener noreferrer" class="text-blue-500 hover:underline">@${displayName}</a>`;
          }

          return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-blue-500 hover:underline">@unknown</a>`; // If no match, keep the original mention
        }
      );
    }
  };

  const getDisplayNameStyle = (): React.CSSProperties => {
    const style: React.CSSProperties = {};

    if (comment.commenter?.has_colored_name_effect === false) return style;
    if (comment.commenter?.enable_name_effect === false) return style;

    // Only apply name color if user has set one
    if (comment.commenter?.name_color) {
      style.color = comment.commenter?.name_color;
    }

    // If glow is enabled, apply glow effects
    if (comment.commenter?.glow_enabled && comment.commenter.glow_color) {
      const glowIntensity = "0 0 10px";
      style.textShadow = `${glowIntensity} ${comment.commenter.glow_color}, ${glowIntensity} ${comment.commenter.glow_color}`;

      // Apply optional animation (only if valid)
      if (
        comment.commenter.glow_animation &&
        comment.commenter.glow_animation !== "none"
      ) {
        if (comment.commenter.glow_animation === "pulse")
          style.animation = `${comment.commenter.glow_animation}-glow 2s ease-in-out infinite`;
      }
    }

    return style;
  };

  const renderReplies = (
    replies: CommentType[],
    parentLevel: number = 0,
    maxDisplayDepth: number = 2
  ) => {
    return (
      <div
        className="space-y-4"
        style={{ width: "100%", maxWidth: "100%", boxSizing: "border-box" }}
      >
        {replies.map((reply) => {
          const isReplyCollapsed = collapsedReplies[reply.id];
          const isReplyActive =
            navigatingReplies &&
            currentReplyIndex >= 0 &&
            allVisibleReplies[currentReplyIndex]?.id === reply.id;

          // Count actual replies to determine if we should show the "Continue thread" button
          const actualReplyCount = reply.reply_count || reply.replies.length;
          // Increment parentLevel for nested replies
          const isLastReplyAtMaxDepth =
            parentLevel + 1 >= maxDisplayDepth && actualReplyCount > 0;

          // Only show "Continue thread" button if we're not in a focused thread
          // and if this reply is at the max display depth
          const shouldShowContinueThread =
            !focusedThread && isLastReplyAtMaxDepth;

          return (
            <div
              key={reply.id}
              style={{ width: "100%", boxSizing: "border-box" }}
            >
              <Reply
                id={`reply-${reply.id}`}
                openImageModal={openImageModal}
                reply={reply}
                replyingTo={replyingTo}
                setReplyingTo={setReplyingTo}
                rawThreadReplies={tempThreadComments || undefined}
                onReplySubmit={(text) => {
                  // Change from boolean to reply ID
                  onReplySubmit(text, reply.id);

                  // If in focused thread, we need to update the focused thread state
                  if (focusedThread) {
                    // Force a refresh of the focused thread data
                    setTimeout(() => {
                      fetchMoreReplies(focusedThread.parentId);
                    }, 100);
                  }
                }}
                insertFormat={insertFormat}
                renderReplies={(nestedReplies) => {
                  // Only render nested replies if:
                  // 1. We're in a focused thread view, OR
                  // 2. We haven't reached max display depth yet
                  if (focusedThread || parentLevel + 1 < maxDisplayDepth) {
                    return renderReplies(
                      nestedReplies,
                      parentLevel + 1,
                      maxDisplayDepth
                    );
                  }
                  // Otherwise return null (don't render)
                  return null;
                }}
                isCollapsed={isReplyCollapsed}
                toggleCollapse={() => toggleReplyCollapse(reply.id)}
                parentLevel={parentLevel}
                onVote={onVote}
                isActive={isReplyActive}
                userData={userData}
                errorWhenSubmitting={errorWhenSubmitting}
                editingId={editingId}
                setEditingId={setEditingId}
                sectionId={commentSectionId}
                comments={[...comments, ...replies]} // Combine comments and replies arrays
                setComments={setComments}
                setErrorWhenSubmitting={setErrorWhenSubmitting}
                setWhichCommentError={setWhichCommentError}
                whichCommentError={whichCommentError}
                setPinnedComment={setPinnedComment}
                mods={mods}
                mentionableUsers={mentionableUsers}
                setMentionableUsers={setMentionableUsers}
                isCommentSectionLocked={isCommentSectionLocked}
                gifResults={gifResults}
                handleFetchGifs={handleFetchGifs}
                canPostCommentsBecauseOfAccountAgeRequirement={
                  canPostCommentsBecauseOfAccountAgeRequirement
                }
                allowAttachments={allowAttachments}
                allowUpvoting={allowUpvoting}
                attachmentsDisabledGlobally={attachmentsDisabledGlobally}
              />
              {shouldShowContinueThread && (
                <div className="border-l-2 border-border pl-2 sm:pl-3">
                  <button
                    onClick={() => fetchMoreReplies(reply.id)}
                    className="text-sm text-primary hover:text-primary/80 font-medium flex items-center gap-1 py-1"
                  >
                    <svg
                      className="w-4 h-4"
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
                    Continue this thread ({actualReplyCount} more{" "}
                    {actualReplyCount === 1 ? "reply" : "replies"})
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <AnimatePresence mode="wait">
      {focusedThread ? (
        <motion.div
          id={id}
          className={`${
            isActive && isKeyboardNavigating ? "comment-active" : ""
          } bg-foreground rounded-lg shadow-md border border-border p-4 sm:p-5`}
          key="focused-thread"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{
            duration: 0.2,
            ease: [0.4, 0.0, 0.2, 1], // Smooth easing function
          }}
        >
          {/* Focused thread header */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: 0.1,
              duration: 0.2,
              ease: "easeOut",
            }}
            className="flex items-center gap-2 pb-3 mb-4 border-b border-border"
          >
            {/* Back button */}
            <button
              onClick={handleBackToComments}
              className="text-primary hover:text-primary/80 font-medium flex items-center gap-1 transition-colors"
            >
              <svg
                className="w-4 h-4 transform rotate-180"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
              Back to all comments
            </button>
            <div className="ml-auto flex items-center gap-2">
              <span className="text-secondary text-sm font-medium">
                Thread view
              </span>
            </div>
          </motion.div>

          {editingId === comment.id ? (
            <Edit
              sectionId={commentSectionId}
              commentObj={comment}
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
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                delay: 0.15,
                duration: 0.2,
                ease: "easeOut",
              }}
              className="px-1"
            >
              {/* Render replies */}
              {renderReplies(focusedThread.replies, focusedThread.level, 10)}

              {/* Reply form logic */}
              {replyingTo === focusedThread.parentId ? (
                <ReplyForm
                  commentId={focusedThread.parentId}
                  onSubmit={(text) => {
                    onReplySubmit(text, focusedThread.parentId);
                    setTimeout(() => {
                      fetchMoreReplies(focusedThread.parentId);
                    }, 100);
                  }}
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
              ) : (
                <div className="mt-4 pt-2 border-t border-border">
                  <button
                    onClick={() => setReplyingTo(focusedThread.parentId)}
                    className="text-primary hover:text-primary/80 transition-colors font-medium text-sm flex items-center gap-1"
                    disabled={
                      canPostCommentsBecauseOfAccountAgeRequirement !== true
                    }
                  >
                    <svg
                      className="w-4 h-4"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h4v3c0 .6.4 1 1 1h.5c.2 0 .5-.1.7-.3l3.7-3.7H20c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-3 12h-7c-.6 0-1-.4-1-1s.4-1 1-1h7c.6 0 1 .4 1 1s-.4 1-1 1zm0-3h-7c-.6 0-1-.4-1-1s.4-1 1-1h7c.6 0 1 .4 1 1s-.4 1-1 1zm0-3h-7c-.6 0-1-.4-1-1s.4-1 1-1h7c.6 0 1 .4 1 1s-.4 1-1 1z" />
                    </svg>
                    Reply to this thread
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </motion.div>
      ) : (
        <motion.div
          id={id}
          key="normal-comment"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={`group border-b border-border pb-4 last:border-0 ${
            isActive && isKeyboardNavigating ? "comment-active" : ""
          }`}
        >
          <style jsx>{`
            @keyframes pulse-glow {
              0%,
              100% {
                text-shadow: 0 0 5px ${comment.commenter?.glow_color},
                  0 0 10px ${comment.commenter?.glow_color},
                  0 0 15px ${comment.commenter?.glow_color};
              }
              50% {
                text-shadow: 0 0 10px ${comment.commenter?.glow_color},
                  0 0 20px ${comment.commenter?.glow_color},
                  0 0 30px ${comment.commenter?.glow_color};
              }
            }
          `}</style>

          {/* Only render editing interface if the comment is being edited */}
          {editingId === comment.id ? (
            <Edit
              sectionId={commentSectionId}
              commentObj={comment}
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
            <motion.div
              id={id}
              key="normal-comment"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className={`group border-b border-border pb-4 last:border-0 ${
                isActive && isKeyboardNavigating ? "comment-active" : ""
              }`}
            >
              <div className="flex gap-2 sm:gap-3">
                <div className="flex-1 min-w-0">
                  {errorWhenSubmitting &&
                  Number(comment.id) === whichCommentError ? (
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
                  <div className="relative mb-1">
                    {" "}
                    {/* Use relative for positioning the button */}
                    <div className="flex items-center gap-2 sm:gap-3">
                      {" "}
                      {/* Flex for Avatar + Text Block */}
                      {/* Avatar */}
                      <div
                        ref={avatarWrapperRef}
                        className="relative flex-shrink-0"
                        onMouseEnter={handleMouseEnter}
                        onMouseLeave={handleMouseLeave}
                        onClick={handleClick}
                        // Add cursor pointer for mobile tap indication
                        style={{
                          cursor: isTouchDevice ? "pointer" : "default",
                        }}
                      >
                        {/* 1. Avatar */}
                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-foreground-hover flex items-center justify-center">
                          {/* --- CHANGE BACK to user_pfp --- */}
                          {comment.commenter?.user_pfp ? (
                            <Image
                              // --- CHANGE BACK to user_pfp ---
                              src={comment.commenter.user_pfp}
                              alt="User Profile"
                              width={40}
                              height={40}
                              loading="lazy"
                              className="w-full h-full rounded-full object-cover"
                            />
                          ) : (
                            <span className="text-primary/80 font-semibold text-sm sm:text-base">
                              ??
                            </span>
                          )}
                        </div>
                        {/* --- PROFILE POPOUT (Conditional Rendering) --- */}
                        {isPopoutVisible &&
                          comment.commenter &&
                          (() => {
                            const userData = {
                              userId: comment.commenter.user_id || "",
                              userName: comment.commenter.user_name || "",
                              userDisplayName:
                                comment.commenter.user_display_name,
                              userPfp: comment.commenter.user_pfp,
                              userBio: comment.commenter.user_bio,
                              has_colored_name_effect:
                                comment.commenter.has_colored_name_effect,
                              enable_name_effect:
                                comment.commenter.enable_name_effect,
                              name_color: comment.commenter.name_color,
                              glow_enabled: comment.commenter.glow_enabled,
                              glow_color: comment.commenter.glow_color,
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
                      {/* Username and Timestamp/Edited Block */}
                      <div className="flex-1 min-w-0">
                        {/* Username */}
                        <span className="font-semibold text-text-primary text-sm sm:text-base flex items-center flex-wrap">
                          <span style={getDisplayNameStyle()}>
                            {comment.commenter?.user_display_name ||
                              "Anonymous"}
                          </span>
                          {mods.includes(comment.commenter?.user_id || "") &&
                            comment.commenter?.user_display_name && (
                              <span className="ml-1.5 sm:ml-2 inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0 sm:py-0.5 text-xs font-medium text-primary-foreground bg-primary rounded-full">
                                <RiShieldStarLine className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                                <span className="hidden sm:inline">
                                  Moderator
                                </span>{" "}
                                {/* Hide text on very small screens, show on sm and up */}
                                <span className="sm:hidden">Mod</span>{" "}
                                {/* Show "Mod" on very small screens */}
                              </span>
                            )}
                          {comment.commenter?.bans?.length !== undefined &&
                            comment.commenter?.bans?.length > 0 &&
                            comment.commenter?.user_display_name && (
                              <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-danger-text bg-danger rounded-full">
                                <RiForbid2Line className="h-3.5 w-3.5" />
                                Banned
                              </span>
                            )}
                        </span>
                        {/* Timestamp & Edited Status Row */}
                        <div className="flex items-center flex-wrap gap-x-1.5 sm:gap-x-2 text-xs sm:text-sm text-text-secondary mt-0.5">
                          {/* Timestamp */}
                          <span>{timestamp}</span>
                          {/* Edited Status */}
                          {comment.is_edited ? (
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
                      </div>
                    </div>
                    {/* Collapse Button (Positioned absolutely relative to the outer header block) */}
                    <button
                      className="absolute top-0 right-0 text-text-secondary/70 hover:text-text-secondary rounded p-0.5 hover:bg-foreground-hover" // Position like in Reply.tsx
                      onClick={() => setIsCollapsed(!isCollapsed)}
                      title={isCollapsed ? "Expand" : "Collapse"}
                    >
                      {isCollapsed ? (
                        <svg
                          className="w-4 h-4" // Use same size as Reply.tsx
                          viewBox="0 0 20 20" // Use same viewBox as Reply.tsx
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
                          className="w-4 h-4" // Use same size as Reply.tsx
                          viewBox="0 0 20 20" // Use same viewBox as Reply.tsx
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
                  </div>{" "}
                  {/* End Header Block */}
                  <motion.div
                    initial={false}
                    animate={{
                      height: isCollapsed ? 0 : "auto",
                      opacity: isCollapsed ? 0 : 1,
                    }}
                    className="overflow-hidden w-full max-w-full pb-1"
                  >
                    <div
                      className="pl-10 sm:pl-13"
                      style={{ isolation: "isolate" }}
                    >
                      {" "}
                      {/* You can adjust padding here, e.g., pt-1 pb-2 */}
                      {comment.content ? (
                        <MarkdownRenderer content={comment.content} />
                      ) : comment.is_deleted &&
                        comment.is_deleted === true &&
                        !comment.attachment ? (
                        <div className="text-red-400 italic pb-2">
                          This comment has been deleted.
                        </div>
                      ) : null}
                      {/* Render the image if it exists */}
                      {comment.attachment && (
                        // Container for image and spoiler overlay
                        <div className="mt-4 pb-2 relative max-w-full max-h-64 inline-block overflow-hidden rounded-lg">
                          {/* Spoiler Overlay */}
                          {comment.attachment_is_spoiler &&
                            !isSpoilerRevealed && (
                              <motion.div
                                initial={{ opacity: 1 }}
                                animate={{ opacity: isSpoilerRevealed ? 0 : 1 }}
                                transition={{ duration: 0.3 }}
                                className="absolute inset-0 rounded-lg shadow-md bg-black/70 backdrop-blur-md flex items-center justify-center cursor-pointer z-10"
                                onClick={(e) => {
                                  e.stopPropagation(); // Prevent image modal click
                                  setIsSpoilerRevealed(true);
                                }}
                                style={{
                                  pointerEvents: isSpoilerRevealed
                                    ? "none"
                                    : "auto",
                                }} // Disable pointer events when revealed
                              >
                                <div className="text-center p-4 flex flex-col items-center">
                                  <RiEyeCloseLine className="text-white w-8 h-8 mb-2" />{" "}
                                  {/* Icon */}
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
                            src={comment.attachment}
                            alt="Attachment"
                            width={256}
                            height={256}
                            loading="lazy"
                            unoptimized
                            className={`block max-w-full max-h-64 rounded-lg shadow-md transition-filter duration-300 ${
                              comment.attachment_is_spoiler &&
                              !isSpoilerRevealed
                                ? "blur-sm scale-105"
                                : "blur-0 scale-100"
                            } ${
                              // Add cursor pointer if not spoiler OR if spoiler is revealed
                              !comment.attachment_is_spoiler ||
                              isSpoilerRevealed
                                ? "cursor-pointer"
                                : ""
                            }`}
                            style={{
                              objectFit: "contain",
                            }}
                            // Allow opening if not spoiler OR if spoiler is revealed
                            onClick={() => {
                              if (
                                comment.attachment &&
                                (!comment.attachment_is_spoiler ||
                                  isSpoilerRevealed)
                              ) {
                                openImageModal(comment.attachment);
                              }
                            }}
                          />
                        </div>
                      )}
                    </div>
                    <div className="pl-7.5 sm:pl-11 -mt-1.5">
                      <div className="flex items-center gap-2 sm:gap-2 text-xs sm:text-sm">
                        <div className="flex items-center gap-0 relative group">
                          {/* Upvote */}
                          <div
                            className="relative"
                            onPointerEnter={(e) => onTriggerEnter("up", e)}
                            onPointerLeave={onTriggerLeave}
                            onPointerDown={(e) => onTriggerPointerDown("up", e)}
                            onPointerUp={() => onTriggerPointerUp("up")}
                            title={isMobile ? "Tap to vote" : "Hover to see voters"}
                          >
                            <button
                              // Desktop click still votes normally
                              onClick={() => !isMobile && handleVote("up")}
                              className={`p-1.5 hover:bg-[var(--color-foreground-hover)] rounded-md transition-all duration-150 hover:scale-110 active:scale-95 ${
                                comment.upvoted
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
                            {renderVoterPopover(comment.upvoters, "up")}
                          </div>

                          {/* Score */}
                          {isMobile ? (
                            <button
                              onClick={() => {
                                setShowVotersPopup(true);
                                setPopupType("upvote");
                              }}
                              className={`font-medium text-xs w-6 text-center transition-colors hover:opacity-70 cursor-pointer p-0.5 rounded ${
                                comment.upvoted
                                  ? "text-orange-500"
                                  : comment.downvoted
                                  ? "text-[var(--color-primary)]"
                                  : "text-[var(--color-text-secondary)]"
                              }`}
                              title="Click to see upvotes and downvotes"
                              disabled={allowUpvoting === false}
                            >
                              {comment.relevance}
                            </button>
                          ) : (
                            <span
                              className={`font-medium text-xs w-6 text-center transition-colors ${
                                comment.upvoted
                                  ? "text-orange-500"
                                  : comment.downvoted
                                  ? "text-[var(--color-primary)]"
                                  : "text-[var(--color-text-secondary)]"
                              }`}
                            >
                              {comment.relevance}
                            </span>
                          )}

                          {/* Downvote */}
                          <div
                            className="relative"
                            onPointerEnter={(e) => onTriggerEnter("down", e)}
                            onPointerLeave={onTriggerLeave}
                            onPointerDown={(e) =>
                              onTriggerPointerDown("down", e)
                            }
                            onPointerUp={() => onTriggerPointerUp("down")}
                            title={isMobile ? "Tap to vote" : "Hover to see voters"}
                          >
                            <button
                              onClick={() => !isMobile && handleVote("down")}
                              className={`p-1.5 hover:bg-[var(--color-foreground-hover)] rounded-md transition-all duration-150 hover:scale-110 active:scale-95 ${
                                comment.downvoted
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
                            {renderVoterPopover(comment.downvoters, "down")}
                          </div>
                        </div>

                        {userData?.isBanned ||
                        (isCommentSectionLocked &&
                          !userData?.isModerator) ? null : (
                          <button
                            className="flex items-center gap-1 text-text-secondary hover:text-primary transition-colors font-medium group focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-1 focus:ring-offset-background p-1 rounded-md hover:bg-foreground-hover"
                            onClick={() => setReplyingTo(comment.id)}
                            aria-label="Reply to this comment"
                            disabled={
                              canPostCommentsBecauseOfAccountAgeRequirement !==
                              true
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
                          commentId={comment.id}
                          commentObj={comment}
                          setEditingId={setEditingId}
                          userData={userData}
                          setComments={setComments}
                          comments={comments}
                          setPinnedComment={setPinnedComment}
                          isCommentSectionLocked={isCommentSectionLocked}
                          mods={mods}
                          isPin={false}
                        />
                      </div>
                    </div>

                    {/* Reply form */}
                    {replyingTo === comment.id && (
                      <ReplyForm
                        commentId={comment.id}
                        onSubmit={(text) => onReplySubmit(text, comment.id)}
                        onCancel={() => setReplyingTo(null)}
                        // Wrap insertFormat to ensure parentId is always passed correctly
                        insertFormat={(format) =>
                          insertFormat(format, comment.id)
                        }
                        userData={userData}
                        mentionableUsers={mentionableUsers}
                        setMentionableUsers={setMentionableUsers}
                        gifResults={gifResults}
                        handleFetchGifs={handleFetchGifs}
                        attachmentsDisabledGlobally={
                          attachmentsDisabledGlobally
                        }
                        allowAttachments={allowAttachments}
                      />
                    )}

                    {/* Replies section */}
                    {comment.replies.length > 0 && (
                      <div className="mt-4 space-y-4 pl-1 sm:pl-2 pb-4">
                        {renderReplies(comment.replies, 0)}
                      </div>
                    )}
                  </motion.div>
                </div>
              </div>
            </motion.div>
          )}
        </motion.div>
      )}

      {showVotersPopup && popupType && (
        <VotersPopup
          commentId={comment.id}
          type={popupType}
          onClose={() => {
            setShowVotersPopup(false);
            setPopupType(null);
          }}
        />
      )}
    </AnimatePresence>
  );
};

// Memoize the component to prevent unnecessary re-renders
export const Comment = React.memo(CommentComponent);
