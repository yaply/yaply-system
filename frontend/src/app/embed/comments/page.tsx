"use client";
import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Comment as CommentType } from "./types";
import { UserData as UserDataType } from "./types";
import { CommentHeader } from "./components/CommentHeader";
import { CommentInput } from "./components/CommentInput";
import CommentList from "./components/CommentList";

export default function CommentsEmbed() {
  const [isLoading, setIsLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isReplyTextareaFocused, setIsReplyTextareaFocused] = useState(false);
  const [sortBy, setSortBy] = useState("best");
  const [isSorted, setIsSorted] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<number | null>(null);
  const [comments, setComments] = useState<CommentType[]>([]);
  const [commentsCounter, setCommentsCounter] = useState(0);
  const [isSortTransitioning, setIsSortTransitioning] = useState(false);
  const [userData, setUserData] = useState<UserDataType | null>(null);

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

  const refreshAccessToken = async () => {
    try {
      const response = await fetch(`${backendUrl}/api/auth/refresh`, {
        method: "POST",
        credentials: "include", // Include cookies in the request
      });

      if (!response.ok) {
        throw new Error("Failed to refresh access token");
      }
      return true;
    } catch (error) {
      console.error("Error refreshing access token:", error);
      return null;
    }
  };

  const loadUserData = async () => {
    try {
      const response = await fetch(`${backendUrl}/api/user/me`, {
        method: "GET",
        credentials: "include", // Include cookies in the request
      });

      if (!response.ok && response.status !== 401) {
        console.log("Token expired, attempting to refresh...");
        const tokenRefreshed = await refreshAccessToken();
        if (tokenRefreshed) {
          // Retry fetching user data after refreshing the token
          return loadUserData();
        } else {
          console.log("Failed to refresh token");
          setUserData(null);
          return;
        }
      }

      if (!response.ok) {
        console.log("No user data found");
        setUserData(null);
        return;
      }

      const data = await response.json();

      // Directly set the user data since the response now matches the userData format
      setUserData(data);
    } catch (error) {
      console.error("Error loading user data:", error);
      setUserData(null);
    }
  };

  useEffect(() => {
    loadUserData();
    console.log(userData);
  }, []);

  const popupRef = useRef<Window | null>(null);
  const [popupClosed, setPopupClosed] = useState(false);

  const openLoginPopup = () => {
    const width = 400;
    const height = 500;
    const left = window.screenX + (window.innerWidth - width) / 2;
    const top = window.screenY + (window.innerHeight - height) / 2;

    const popup = window.open(
      `${window.location.origin}/auth/login`,
      "LoginPopup",
      `width=${width},height=${height},left=${left},top=${top}`
    );

    popupRef.current = popup;

    const interval = setInterval(() => {
      if (!popup || popup.closed) {
        clearInterval(interval);
        setPopupClosed(true);
      }
    }, 500);
  };

  const handleLogout = () => {
    const logout = async () => {
      try {
        const response = await fetch(`${backendUrl}/api/auth/logout`, {
          method: "POST",
          credentials: "include", // Include cookies in the request
        });

        if (response.ok) {
          window.location.reload(); // Refresh the page on successful logout
        } else {
          const errorData = await response.json();
          alert(`Logout failed: ${errorData.message || "Unknown error"}`);
        }
      } catch (error) {
        console.error("Error during logout:", error);
        alert("An error occurred while logging out. Please try again.");
      }
    };

    logout();
  };

  useEffect(() => {
    if (popupClosed) {
      window.location.reload(); // Refresh page when popup is closed
    }
  }, [popupClosed]);

  const searchParams = useSearchParams();
  const comment_section_id = searchParams.get("comment_section_id");
  const decoded_comment_section_id = comment_section_id
    ? decodeURIComponent(comment_section_id)
    : undefined;
  const sort = searchParams.get("sort") || undefined;

  // If required fields are not provided, raise an error.
  if (!decoded_comment_section_id || !sort) {
    return (
      <div className="max-w-2xl mx-auto p-6 sm:p-8 bg-white min-h-screen">
        <div className="text-center bg-gray-100 rounded-2xl p-8 shadow-lg mt-6">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">
            ❌ Yaply Failed to Load
          </h2>
          <p className="text-gray-600">
            If you are the owner of this comment section, please review the
            setup guides again.
          </p>
          <button
            className="mt-6 bg-blue-500 text-white py-2 px-4 rounded-lg shadow-md hover:bg-blue-600 hover:cursor-pointer transition-colors duration-300"
            onClick={() => window.location.reload()}
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  // This function will handle building a proper map out of the comments
  // in order to display parent-children relationships properly
  function buildCommentTree(comments: CommentType[]): CommentType[] {
    const map = new Map<number, CommentType>();

    // Random names for the author (for example purposes)
    const randomNames = [
      "John Doe",
      "Jane Smith",
      "Bob Johnson",
      "Alice Brown",
      "Charlie White",
    ];

    // Initialize map with comment IDs
    comments.forEach((comment) => {
      // Assign a random author name
      const randomAuthor =
        randomNames[Math.floor(Math.random() * randomNames.length)];

      // Convert commented_time to Unix timestamp (milliseconds)
      const unixTimestamp = String(
        Math.floor(Date.parse(comment.commented_time) / 1000)
      ); // Convert to seconds

      // TODO: REPLACE THIS WITH ACTUAL LOGIC ONCE AUTHENTICATION
      if (comment.replying_to) {
        comment.replying_to = "THIS IS TEMPORARY";
      }

      // Initialize each comment with the necessary properties
      map.set(comment.id, {
        ...comment,
        author: randomAuthor, // Random name for author
        commented_time: unixTimestamp, // Convert to Unix timestamp
        replies: [],
      });
    });

    const result: CommentType[] = [];

    comments.forEach((comment) => {
      console.log("Processing comment:", comment); // Debugging line
      if (
        comment.parent_comment_id !== null &&
        comment.parent_comment_id !== undefined
      ) {
        // This comment has a parent, so add it to the parent's replies
        const parent = map.get(comment.parent_comment_id);
        if (parent) {
          console.log("Adding to parent replies:", parent); // Debugging line
          parent.replies.push(map.get(comment.id) as CommentType);
        } else {
          console.log("Parent not found for comment:", comment); // Debugging line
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

  useEffect(() => {
    setIsLoading(true);

    // If required fields are not provided, stop loading and do nothing.
    if (!decoded_comment_section_id || !sort) {
      setIsLoading(false);
      return;
    }

    // Fetch comments from the backend
    setSortBy(sort.toLowerCase());

    const fetchComments = async () => {
      try {
        // Create the query parameters string
        const params = new URLSearchParams({
          comment_section_id: encodeURIComponent(decoded_comment_section_id),
          sort: sort.toLowerCase(),
        }).toString();

        console.log(encodeURIComponent(decoded_comment_section_id));

        // Construct the full URL with query parameters
        const url = `${backendUrl}/api/comments/get_comments?${params}`;

        const response = await fetch(url, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          // TODO: Proper error handling
          throw new Error("Failed to fetch comments");
        }

        const data = await response.json();
        console.log(data);
        const commentsWithReplies = buildCommentTree(data.data.comments);
        setComments(commentsWithReplies);
        setCommentsCounter(data.data.comments_count || 0);
      } catch (error) {
        console.error("Error fetching comments:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchComments();

    // Set isLoading to false after setting comments
    setIsLoading(false);
  }, []); // Empty dependency array ensures this runs once

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest(".comment-actions")) {
        setActiveDropdown(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    // Skip sorting if the comments are already sorted
    if (isSorted || comments.length === 0) return;

    const sortedComments = [...comments]; // Copy the comments to avoid mutating the original array

    if (sortBy === "best") {
      sortedComments.sort((a, b) => b.relevance - a.relevance);
    } else if (sortBy === "newest") {
      sortedComments.sort(
        (a, b) =>
          Number(b.commented_time) * 1000 - Number(a.commented_time) * 1000
      );
    } else if (sortBy === "oldest") {
      sortedComments.sort(
        (a, b) =>
          Number(a.commented_time) * 1000 - Number(b.commented_time) * 1000
      );
    }

    console.log("Setting sort by: ", sortBy);

    setComments(sortedComments); // Update the comments state with the sorted comments
    setIsSorted(true); // Mark as sorted once done
  }, [sortBy, isSorted]); // This will trigger when sortBy or comments change

  // Function to handle sorting action
  const handleSortChange = (newSort: string) => {
    if (newSort === sortBy) return;

    // Start transition animation
    setIsSortTransitioning(true);

    // Wait a short delay before changing sort to allow exit animation
    setTimeout(() => {
      setSortBy(newSort);
      setIsSorted(false); // Reset the sorted flag so it can be sorted again

      // End transition animation after sorting completes
      setTimeout(() => {
        setIsSortTransitioning(false);
      }, 500); // This should be slightly longer than the animation duration
    }, 300); // Time for exit animation
  };

  const handleSubmit = (text: string, parentId: number | null = null) => {
    if (!text.trim()) return;

    // Find parent comment to get author information
    let parentAuthor: string | undefined;

    // Create a new comment object (temporary ID before submission)
    const newComment: CommentType = {
      id: Date.now(),
      author: "Current User",
      content: text,
      timestamp: "Just now",
      upvotes: 0,
      downvotes: 0,
      commented_time: Math.floor(Date.now() / 1000).toString(),
      replies: [],
      level: 0,
      parent_comment_id: parentId,
      reply_count: 0,
      replying_to: parentAuthor, // ID of user being replied to
      relevance: 0,
    };

    if (parentId) {
      // If replying to a comment
      setComments((prevComments) => {
        const findAndAddReply = (comments: CommentType[]): CommentType[] => {
          return comments.map((c) => {
            if (c.id === parentId) {
              const newReply: CommentType = {
                ...newComment,
                parent_comment_id: c.id,
                level: (c.level || 0) + 1,
                replying_to: c.commenter_id,
              };

              // TODO: CHANGE WHEN AUTHENTICATION
              parentAuthor = "THIS IS TEMPORARY"; // Set the author being replied to
              newReply.replying_to = parentAuthor; // Set the author being replied to

              return {
                ...c,
                replies: [...c.replies, newReply],
              };
            }

            if (c.replies.length > 0) {
              return {
                ...c,
                replies: findAndAddReply(c.replies),
              };
            }

            return c;
          });
        };

        return findAndAddReply(prevComments);
      });

      // Reset reply state if it matches the current parentId
      if (replyingTo === parentId) {
        setReplyingTo(null);
        setReplyText("");
        setIsReplyTextareaFocused(false);
      }
    } else {
      // If adding a new top-level comment
      setComments((prev) => [newComment, ...prev]);
    }

    // Submit the comment to the backend
    const submitComment = async () => {
      try {
        const response = await fetch(`${backendUrl}/api/comments/add_comment`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            comment_section_id: decoded_comment_section_id,
            comment_content: text,
            parent_comment_id: parentId, // Use the provided parentId
            commenter_id: null, // Add your commenter ID logic here
            attachment: null,
            replying_to: parentAuthor,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to submit comment");
        }

        const data = await response.json();
        console.log("Comment submitted:", data);

        // Once the comment is successfully added, update the comment with the real ID
        setComments((prevComments) => {
          const updateCommentId = (comments: CommentType[]): CommentType[] => {
            return comments.map((c) => {
              // If this is the newly added comment, set the actual ID from the backend
              if (c.id === newComment.id) {
                return {
                  ...c,
                  id: data.data.id, // Replace with the actual ID from the response
                };
              }

              if (c.replies.length > 0) {
                return {
                  ...c,
                  replies: updateCommentId(c.replies),
                };
              }

              return c;
            });
          };

          return updateCommentId(prevComments);
        });
      } catch (error) {
        console.error("Error submitting comment:", error);
      }
    };

    submitComment();
  };

  const insertFormat = (format: string, parentId: number | null = null) => {
    // Find the correct state and setter based on parentId
    let textValue = parentId !== null ? replyText : "";
    let setTextValue = parentId !== null ? setReplyText : null;

    // Get the textarea element to access selection
    let textarea: HTMLTextAreaElement | null = null;

    if (parentId !== null) {
      textarea =
        document.querySelector(`textarea[data-reply-id="${parentId}"]`) ||
        (document.querySelector(
          `#replyTextarea-${parentId}`
        ) as HTMLTextAreaElement);
    } else {
      textarea = document.querySelector("#mainTextarea") as HTMLTextAreaElement;
    }

    // If no textarea found, log warning and return
    if (!textarea) {
      console.warn(
        "Textarea not found for",
        parentId ? `reply ${parentId}` : "main comment"
      );
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    // Use the current value from the DOM element
    const text = textarea.value;

    let prefix = "";
    let suffix = "";

    switch (format) {
      case "bold":
        prefix = "**";
        suffix = "**";
        break;
      case "italic":
        prefix = "_";
        suffix = "_";
        break;
      case "underline":
        prefix = "__";
        suffix = "__";
        break;
      case "strikethrough":
        prefix = "~~";
        suffix = "~~";
        break;
      case "code":
        prefix = "`";
        suffix = "`";
        break;
      case "quote":
        prefix = "> ";
        break;
      case "spoiler":
        prefix = "||";
        suffix = "||";
        break;
    }

    const newText =
      text.substring(0, start) +
      prefix +
      text.substring(start, end) +
      suffix +
      text.substring(end);

    // For replies, update the React state
    if (parentId !== null && setTextValue) {
      setTextValue(newText);
    } else {
      // For main comment, rely on the component's internal state management
      textarea.value = newText;
      // Trigger input event to ensure React components update
      const event = new Event("input", { bubbles: true });
      textarea.dispatchEvent(event);
    }

    // Set cursor position after React has updated the DOM
    setTimeout(() => {
      const newPosition = start + prefix.length + (end - start) + suffix.length;
      textarea.focus();
      textarea.setSelectionRange(newPosition, newPosition);
    }, 0);
  };

  return (
    <div className="max-w-2xl mx-auto p-6 sm:p-6 p-3 bg-white min-h-screen">
      {userData ? (
        <>
          <p className="text-black">yo {userData.userName}</p>
          <button
            className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition"
            onClick={handleLogout}
          >
            Logout
          </button>
        </>
      ) : (
        <button
          className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition"
          onClick={openLoginPopup}
        >
          Login
        </button>
      )}

      <CommentHeader
        commentCount={commentsCounter}
        sortBy={sortBy}
        setSortBy={handleSortChange}
      />

      <CommentInput onSubmit={handleSubmit} insertFormat={insertFormat} />

      {/* Conditional Rendering */}
      {isLoading ? (
        <div className="flex justify-center items-center h-full">
          {/* TODO: replace this with an actual loading animation 🤔 */}
          <span>Loading comments...</span>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={sortBy}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{
              type: "spring",
              stiffness: 260,
              damping: 20,
              mass: 0.5,
            }}
          >
            <CommentList
              comments={comments}
              replyingTo={replyingTo}
              setReplyingTo={setReplyingTo}
              handleSubmit={handleSubmit}
              insertFormat={insertFormat}
              setIsLoading={setIsLoading}
              isSortTransitioning={isSortTransitioning}
              sortKey={sortBy}
              commentSectionId={decoded_comment_section_id}
            />
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
