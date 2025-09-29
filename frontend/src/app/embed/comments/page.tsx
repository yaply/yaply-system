"use client";
import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Comment as CommentType } from "./types";
import { UserData as UserDataType } from "./types";
import { CommentHeader } from "./components/CommentHeader";
import { CommentInput } from "./components/CommentInput";
import CommentList from "./components/CommentList";
import CommentPreview from "./components/CommentPreview";
import { sanitizeComment } from "./hooks/useSanitizeComment";
import { Bounce, ToastContainer } from "react-toastify";
import LockSection from "./components/LockSection";
import { RiPushpinLine, RiLockLine, RiShareLine } from "react-icons/ri";

export default function CommentsEmbed() {
  return (
    <Suspense fallback={<div>Loading comments...</div>}>
      <CommentsEmbedContent />
    </Suspense>
  );
}

function CommentsEmbedContent() {
  const [isLoading, setIsLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyText, setReplyText] = useState(""); // eslint-disable-line @typescript-eslint/no-unused-vars
  const [isReplyTextareaFocused, setIsReplyTextareaFocused] = useState(false); // eslint-disable-line @typescript-eslint/no-unused-vars
  const [sortBy, setSortBy] = useState("best");
  const [isSorted, setIsSorted] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<number | null>(null); // eslint-disable-line @typescript-eslint/no-unused-vars
  const [comments, setComments] = useState<CommentType[]>([]);
  const [commentsCounter, setCommentsCounter] = useState(0);
  const [isSortTransitioning, setIsSortTransitioning] = useState(false);
  const [userData, setUserData] = useState<UserDataType | null>(null);
  const [haveHighlightedComment, setHaveHighlightedComment] = useState(false);
  const [pinnedComment, setPinnedComment] = useState<CommentType | null>(null);
  const [highlightedCommentObj, setHighlightedCommentObj] = useState<CommentType | null>(null);
  const [hasAttachmentMainComment, setHasAttachmentMainComment] = useState<boolean>(false);
  const [errorWhenSubmitting, setErrorWhenSubmitting] = useState<string | null>(null);
  const [whichCommentError, setWhichCommentError] = useState<number | null>(null);
  const [mods, setMods] = useState<string[]>([]); // Store moderators
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [mentionableUsers, setMentionableUsers] = useState<string[]>([]); // Store mentionable users in format UserDisplayName:::UserName:::UserProfilePic:::UUID
  const [commentsFromThread, setCommentsFromThread] = useState<CommentType[]>([]);
  const [isCommentSectionLocked, setIsCommentSectionLocked] = useState<boolean>(false);

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [selectedGif, setSelectedGif] = useState<string | null>(null); // Stores GIF URL
  const [isGifPickerOpen, setIsGifPickerOpen] = useState(false);
  const [gifResults, setGifResults] = useState<unknown[]>([]);

  const [editingId, setEditingId] = useState<number | null>(null);

  const [defaultTheme, setDefaultTheme] = useState<string>('white');

  const [hasWebsiteRules, setHasWebsiteRules] = useState<boolean>(false);

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
  const offsetRef = useRef(200);

  const searchParams = useSearchParams();
  const comment_section_id = searchParams.get("comment_section_id");
  const decoded_comment_section_id = comment_section_id
    ? decodeURIComponent(comment_section_id)
    : undefined;

  const fetchGifs = async (query: string) => { // eslint-disable-line @typescript-eslint/no-unused-vars
    const apiKey = process.env.NEXT_PUBLIC_TENOR_API_KEY;
    const endpoint = query
      ? `https://tenor.googleapis.com/v2/search?q=${query}&key=${apiKey}&limit=12`
      : `https://tenor.googleapis.com/v2/featured?key=${apiKey}&limit=12`;
  
    const res = await fetch(endpoint);
    const data = await res.json();
    setGifResults(data.results);
  };


  const refreshAccessToken = useCallback(async () => {
    try {
      const response = await fetch(`${backendUrl}/api/auth/refresh`, {
        method: "POST",
        credentials: "include", // Include cookies in the request
      });

      if (!response.ok) {
        console.log("Failed to refresh access token...");
        return;
      }
      return true;
    } catch (error) {
      console.error("Error refreshing access token:", error);
      return null;
    }
  }, [backendUrl]);

  const [toastTheme, setToastTheme] = useState<'light' | 'dark'>('light');

  useEffect(() => {
  const currentTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  setToastTheme(currentTheme);

  // Optional: Listen for theme changes if your app supports live theme switching
  const observer = new MutationObserver(() => {
    setToastTheme(document.documentElement.classList.contains('dark') ? 'dark' : 'light');
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}, []);

  const loadUserData = useCallback(async () => {
    try {
      const response = await fetch(`${backendUrl}/api/user/me`, {
        method: "POST",
        credentials: "include", // Include cookies in the request
        headers: {
          "Content-Type": "application/json",
          "X-Referer": decodeURIComponent(window.location.href),
        },
        body: JSON.stringify({
          comment_section_id: comment_section_id,
        }),
      });

      if (!response.ok) {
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
  }, [backendUrl, comment_section_id, refreshAccessToken]);

  useEffect(() => {
    loadUserData();
    console.log(userData);
  }, [loadUserData, userData]);

  const sort = searchParams.get("sort") || undefined;
  const highlightedComment = searchParams.get("highlight") || undefined; // TEMPORARY

  // This function will handle building a proper map out of the comments
  // in order to display parent-children relationships properly
  const buildCommentTree = useCallback((comments: CommentType[]): CommentType[] => {
    const map = new Map<number, CommentType>();

    // Initialize map with comment IDs
    comments.forEach((comment) => {

      // Convert commented_time to Unix timestamp (milliseconds)
      const unixTimestamp = String(
        Math.floor(Date.parse(comment.commented_time) / 1000)
      ); // Convert to seconds

      let upvoted: boolean = false;
      let downvoted: boolean = false;
      if ((comment.upvoters ?? []).length > 0) {
        upvoted = true;
      }
      if ((comment.downvoters ?? []).length > 0) {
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
      });

      // build mentionable users
      let shouldAdd: boolean = true;
      mentionableUsers.forEach(user => {
        if (comment.commenter && comment.commenter?.user_id && user.endsWith(comment.commenter?.user_id)) {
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
        const updatedContent = comment.content.replace(mentionRegex, (match, username) => {
          console.log("Looping through each mention match:", match); // Debugging line
          const user = mentionableUsers.find((user) => {
            const [, userName] = user.split(":::");
            return userName === username;
          });

          if (user) {
            console.log("Found user:", user); // Debugging line
            const [displayName, userName, , UUID] = user.split(":::");
            if (comment.mentions) comment.mentions.push(UUID); // Add the UUID to the mentions array
            else comment.mentions = [UUID]; // Initialize the mentions array if it doesn't exist
            console.log("Replacing with", `<a href="/u/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`)
            return `<a href="/u/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
          }

          return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`; // If no match, keep the original mention
        });

        // Update the map with the new content
        const commentInMap = map.get(comment.id);
        if (commentInMap) {
          commentInMap.content = updatedContent;
          map.set(comment.id, commentInMap); // Optional since the object is mutated, but safe
        }
      }

      console.log("After replacing content: ", comment.content);
    })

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

      // this is for comment sharing
      if (comment.isHighlighted) {
        setHighlightedCommentObj(comment);
        setHaveHighlightedComment(true);
      }
    });

    console.log("Final comment tree:", result); // Debugging line
    return result;
  }, [mentionableUsers, setHighlightedCommentObj, setHaveHighlightedComment]);

  // Initial data fetching effect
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
          highlightComment: highlightedComment || "null"
        }).toString();

        console.log(encodeURIComponent(decoded_comment_section_id));

        // Construct the full URL with query parameters
        const url = `${backendUrl}/api/comments/get_comments?${params}`;

        let userIp = "";
        try {
          const ipRes = await fetch("https://api.ipify.org?format=json");
          if (ipRes.ok) {
            const ipData = await ipRes.json();
            userIp = ipData.ip;
          }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
          // If failed, leave userIp as empty string
        }

        console.log("User IP Address:", userIp);

        const response = await fetch(url, {
          method: "GET",
          credentials: 'include',
          headers: {
            "Content-Type": "application/json",
            "X-Forwarded-For": userIp,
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
        setMods(data.data.mods || []); // Store moderators
        setIsCommentSectionLocked(data.data.is_locked);
        setHasWebsiteRules(data.data.has_rules || false);
        if (data.data.pinned_comment) {
          setPinnedComment(data.data.pinned_comment);
        }

        if (data.data.theme.theme) {
          setDefaultTheme(data.data.theme.theme);
        }

        // hide "fetching more comments"
        if (data.data.comments_count < 100) {
            // Select the div with id loadingMoreComments and hide it
            const loadingDiv = document.getElementById("loadingMoreComments");
            if (loadingDiv) {
            loadingDiv.style.display = "none";
            }
        }
      } catch (error) {
        console.error("Error fetching comments:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchComments();

    // Set isLoading to false after setting comments
    setIsLoading(false);
  }, [backendUrl, buildCommentTree, decoded_comment_section_id, highlightedComment, sort]); // Include all dependencies

  // Click outside handler for dropdown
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

  // Comment sorting effect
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
  }, [sortBy, isSorted, comments]); // Added 'comments' dependency

  // Fetch more comments callback
  const fetchMoreComments = useCallback(async () => {
    // If required fields are not provided, stop loading and do nothing.
    if (!decoded_comment_section_id || !sort) {
      return;
    }

    const fetchComments = async () => {
      try {
        // Create the query parameters string
        const params = new URLSearchParams({
          comment_section_id: encodeURIComponent(decoded_comment_section_id),
          sort: sort.toLowerCase(),
          highlightComment: highlightedComment || "null",
          offset: String(offsetRef.current),
        }).toString();

        // Construct the full URL with query parameters
        const url = `${backendUrl}/api/comments/get_comments?${params}`;

        const response = await fetch(url, {
          method: "GET",
          credentials: 'include',
          headers: {
            "Content-Type": "application/json",
          },
        });

        if (!response.ok) {
          // TODO: Proper error handling
          throw new Error("Failed to fetch comments");
        }

        const data = await response.json();

        if ((data.data.comments).length === 0) {
          const loadingDiv = document.getElementById("loadingMoreComments");
          // remove the div if no more comments
          if (loadingDiv) {
            loadingDiv.remove();
          }
          return;
        }

        if (data.data.theme.theme) {
          setDefaultTheme(data.data.theme.theme);
        }

        const allComments: CommentType[] = [...comments, ...data.data.comments];
        const commentsWithReplies = buildCommentTree(allComments);
        setComments((prevComments) => [...prevComments, ...commentsWithReplies]);
      } catch (error) {
        console.error("Error fetching comments:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchComments();
  }, [decoded_comment_section_id, sort, highlightedComment, backendUrl, comments, buildCommentTree, setDefaultTheme, setComments, setIsLoading]);

  // Infinite scroll effect
  useEffect(() => {
    let timeoutId: NodeJS.Timeout | null = null;
  
    const handleScroll = () => {
      const loadingDiv = document.getElementById("loadingMoreComments");
  
      if (!loadingDiv || loadingMoreComments) return;
  
      const rect = loadingDiv.getBoundingClientRect();
      const isVisible = rect.top >= 0 && rect.bottom <= window.innerHeight;
  
      if (isVisible && !loadingMoreComments) {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          setLoadingMoreComments(true);
          fetchMoreComments();
          offsetRef.current = offsetRef.current + 10;
          setLoadingMoreComments(false);
        }, 300);
      }
    };
  
    window.addEventListener("scroll", handleScroll);
    handleScroll(); // <-- Trigger the check immediately on mount
  
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [loadingMoreComments, fetchMoreComments]);

  // Embed script communication effect
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data.type === "SET_THEME") {
        setDefaultTheme(event.data.theme);
      }
    }

    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, []);

  // Initial data fetching effect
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
          highlightComment: highlightedComment || "null"
        }).toString();

        console.log(encodeURIComponent(decoded_comment_section_id));

        // Construct the full URL with query parameters
        const url = `${backendUrl}/api/comments/get_comments?${params}`;

        let userIp = "";
        try {
          const ipRes = await fetch("https://api.ipify.org?format=json");
          if (ipRes.ok) {
            const ipData = await ipRes.json();
            userIp = ipData.ip;
          }
        } catch (_e) { // eslint-disable-line @typescript-eslint/no-unused-vars
          // If failed, leave userIp as empty string
        }

        console.log("User IP Address:", userIp);

        const response = await fetch(url, {
          method: "GET",
          credentials: 'include',
          headers: {
            "Content-Type": "application/json",
            "X-Forwarded-For": userIp,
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
        setMods(data.data.mods || []); // Store moderators
        setIsCommentSectionLocked(data.data.is_locked);
        setHasWebsiteRules(data.data.has_rules || false);
        if (data.data.pinned_comment) {
          setPinnedComment(data.data.pinned_comment);
        }

        if (data.data.theme.theme) {
          setDefaultTheme(data.data.theme.theme);
        }

        // hide "fetching more comments"
        if (data.data.comments_count < 100) {
            // Select the div with id loadingMoreComments and hide it
            const loadingDiv = document.getElementById("loadingMoreComments");
            if (loadingDiv) {
            loadingDiv.style.display = "none";
            }
        }
      } catch (error) {
        console.error("Error fetching comments:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchComments();

    // Set isLoading to false after setting comments
    setIsLoading(false);
  }, [backendUrl, buildCommentTree, decoded_comment_section_id, highlightedComment, sort]); // Include all dependencies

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
  }, [sortBy, isSorted, comments]); // Added 'comments' to the dependency array

  // If required fields are not provided, raise an error.
  if (!decoded_comment_section_id || !sort) {
    return (
      <div className="max-w-2xl mx-auto p-6 sm:p-8 bg-background min-h-screen">
        <div className="text-center bg-foreground rounded-2xl p-8 shadow-lg mt-6">
          <h2 className="text-2xl font-bold text-text-primary mb-4">
            ❌ Yaply Failed to Load
          </h2>
          <p className="text-text-secondary">
            If you are the owner of this comment section, please review the
            setup guides again.
          </p>
          <button
            className="mt-6 bg-primary text-primary-foreground py-2 px-4 rounded-lg shadow-md hover:opacity-90 hover:cursor-pointer transition-colors duration-300"
            onClick={() => window.location.reload()}
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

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
    console.log("We're handling submit...")
    let selectedImage: File | string | null = null;
    let imageIsSpoiler: boolean = false;
    let hasGifAttached: boolean = false;
    // Check if parentId is null

    console.log("parentId:", parentId);
  
    let parentCommentUserIdForThreads: string | null = null;
    let parentCommentUserDisplayNameForThreads: string | null = null;
    let parentCommentUserNameForThreads: string | null = null; // <-- Add this
    console.log("Comments from thread:", commentsFromThread);
    commentsFromThread.forEach(element => {
      if (element.id === parentId && element.commenter) { // Ensure commenter object exists
        console.log("Found comment from thread...");
        parentCommentUserIdForThreads = element.commenter.user_id;
        parentCommentUserDisplayNameForThreads = element.commenter.user_display_name;
        parentCommentUserNameForThreads = element.commenter.user_name; // <-- Extract user_name
      }
    });

    if (parentId === null) {
      // Attempt to extract an optional image from the main comment input
      const attachmentMainDiv = document.getElementById("attachment_main");
      const fileInput = attachmentMainDiv?.querySelector("input[type='file']") as HTMLInputElement | null;
      const gifElement = attachmentMainDiv?.querySelector("img");
      const gif = gifElement ? gifElement.src : null;

      if (fileInput && fileInput.files && fileInput.files.length > 0) {
        selectedImage = fileInput.files[0];

        // Check if the image is marked as a spoiler
        const isSpoiler = fileInput?.dataset.spoiler === "true";
        imageIsSpoiler = isSpoiler || false;

        // Clear the attachment from the input field after selecting the image
        fileInput.value = "";

        // Optionally, you can handle the image preview or reset the input field here
        console.log("Image attached to the comment:", selectedImage);
      } else if (gif) {
        selectedImage = gif;

        const isSpoiler = gifElement?.dataset.spoiler === "true";
        imageIsSpoiler = isSpoiler || false;

        if (fileInput) fileInput.value = "";
        setSelectedGif(null);

        hasGifAttached = true;

        console.log("Image attached to the comment:", selectedImage);
      } else {
        console.log("No image found in the main comment input.");
      }
    } else {
      // Attempt to extract an optional image from the reply comment input
      const attachmentReplyDiv = document.getElementById("attachment_reply");
      const fileInput = attachmentReplyDiv?.querySelector("input[type='file']") as HTMLInputElement | null;
      const gifElement = attachmentReplyDiv?.querySelector("img");
      const gif = gifElement ? gifElement.src : null;

      if (fileInput && fileInput.files && fileInput.files.length > 0) {
        selectedImage = fileInput.files[0];

        // Check if the image is marked as a spoiler
        const isSpoiler = fileInput?.dataset.spoiler === "true";
        imageIsSpoiler = isSpoiler || false;

        // Clear the attachment from the input field after selecting the image
        fileInput.value = "";

        // Optionally, you can handle the image preview or reset the input field here
        console.log("Image attached to the comment:", selectedImage);
      } else if (gif) {
        selectedImage = gif;

        const isSpoiler = gifElement?.dataset.spoiler === "true";
        imageIsSpoiler = isSpoiler || false;

        if (fileInput) fileInput.value = "";
        setSelectedGif(null);

        hasGifAttached = true;

        console.log("Image attached to the comment:", selectedImage);
      } else {
        console.log("No image found in the main comment input.");
      }
    }

    if (!text.trim() && !selectedImage) return;

    // Find parent comment to get author information
    let parentAuthor: string | undefined;

    // Create a new comment object (temporary ID before submission)
    const newComment: CommentType = {
      id: Date.now(),
      commenter: {
        user_id: userData?.userId || "",
        user_name: userData?.userName || "",
        user_display_name: userData?.userDisplayName || "",
        user_pfp: userData?.userPfp || "",
        user_bio: userData?.userBio || "",
      },
      content: text,
      timestamp: "Just now",
      upvotes: 0,
      downvotes: 0,
      commented_time: Math.floor(Date.now() / 1000).toString(),
      replies: [],
      level: 0,
      parent_comment_id: parentId,
      reply_count: 0,
      relevance: 0,
      attachment: selectedImage instanceof File ? URL.createObjectURL(selectedImage) : selectedImage,
      attachment_is_spoiler: imageIsSpoiler,
      is_edited: false,
      comment_section_id: decoded_comment_section_id,
      is_deleted: false,
    };

    if (parentId) {
      // If replying to a comment
      setComments((prevComments) => {
        console.log("This is comments:", comments);
        const findAndAddReply = (comments: CommentType[]): CommentType[] => {
          return comments.map((c) => {
            if (c.id === parentId) {
              const newReply: CommentType = {
                ...newComment,
                parent_comment_id: c.id,
                level: (c.level || 0) + 1,
                replying_to: {
                  user_id: c.commenter?.user_id || null,
                  user_display_name: c.commenter?.user_display_name || null,
                  user_name: c.commenter?.user_name || null, // <-- Add this
                }
              };

              parentAuthor = c.commenter?.user_id || undefined;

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

        console.log("Checking if replying_to is null...");
        if (!parentAuthor || parentAuthor === "") { // This logic might need review if parentAuthor is only a UUID
          console.log("It is... Setting new replying to...");
          newComment.replying_to = { 
            user_id: parentCommentUserIdForThreads, // Already potentially null from extraction
            user_display_name: parentCommentUserDisplayNameForThreads, // Already potentially null
            user_name: parentCommentUserNameForThreads // <-- Add this
          };
          // Ensure parentAuthor is set correctly if it's just the ID
          if (parentCommentUserIdForThreads) {
            parentAuthor = parentCommentUserIdForThreads;
          }
          console.log("New replying to: ", newComment.replying_to);
        }


        const formData = new FormData();
        formData.append("comment_section_id", decoded_comment_section_id);
        formData.append("comment_content", text);
        formData.append("parent_comment_id", parentId ? String(parentId) : "");
        formData.append("commenter_id", userData?.userId || "");
        formData.append("replying_to", parentAuthor || "");
        formData.append("attachment_is_spoiler", String(imageIsSpoiler));
        if (hasGifAttached) {
          if (selectedImage) {
            formData.append("attachment_tenor", selectedImage);
          }
        } else if (selectedImage) {
          formData.append("attachment", selectedImage);
        }

        const response = await fetch(`${backendUrl}/api/comments/add_comment`, {
          method: "POST",
          credentials: "include", // Include cookies in the request
          body: formData,
        });


        if (!response.ok) {
          let error_message: string = "Your comment was not submitted.";
          try {
            const data = await response.json();
            error_message += " " + data.message;
            newComment.error = error_message;
            const unixTimestamp = Math.floor(Date.now() / 1000).toString();
            setErrorWhenSubmitting(`${error_message} (Timestamp: ${unixTimestamp})`);
            setWhichCommentError(newComment.id);
            console.log(newComment.error);
          } catch {
            error_message += " Unknown error. Contact support."
            newComment.error = error_message;
            const unixTimestamp = Math.floor(Date.now() / 1000).toString();
            setErrorWhenSubmitting(`${error_message} (Timestamp: ${unixTimestamp})`);
            setWhichCommentError(newComment.id);
            console.log(newComment.error);
          }

          throw new Error();
        }

        const data = await response.json();
        console.log("Comment submitted:", data);

        // Once the comment is successfully added, update the comment with the real ID
        setComments((prevComments) => {
          const updateCommentId = (comments: CommentType[]): CommentType[] => {
            return comments.map((c) => {
              // If this is the newly added comment, set the actual ID from the backend
              if (c.id === newComment.id) {
                if (c.content) {
                  console.log("Comment has content");
                  const mentionRegex = /@(\w+)/g;
                  c.content = c.content.replace(mentionRegex, (match, username) => {
                    console.log("Looping through each mention match:", match); // Debugging line
                    const user = mentionableUsers.find((user) => {
                      const [, userName] = user.split(":::");
                      return userName === username;
                    });
          
                    if (user) {
                      console.log("Found user:", user); // Debugging line
                      const [displayName, userName, , UUID] = user.split(":::");
                      if (c.mentions) c.mentions.push(UUID); // Add the UUID to the mentions array
                      else c.mentions = [UUID]; // Initialize the mentions array if it doesn't exist
                      return `<a href="/u/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
                    }
          
                    return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`; // If no match, keep the original mention
                  });
                }

                return {
                  ...c,
                  content: c.content ? sanitizeComment(c.content) : null,
                  id: data.data.id, // Replace with the actual ID from the response
                  attachment: data.data.attachment,
                  commenter_id: data.data.commenter_id,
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

  // handle unpinning
  const handleUnpin = async () => {
    setPinnedComment(null);
    const response = await fetch(`${backendUrl}/api/comments/pin_comment`, { // eslint-disable-line @typescript-eslint/no-unused-vars
      method: "POST",
      credentials: "include", // Include cookies in the request
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        comment_section_id: decoded_comment_section_id,
        comment_id: -1
      }),
    });
  }


  const insertFormat = (
    formatOrMarkdown: string,
    parentId: number | null = null,
    customFileInputRef?: React.RefObject<HTMLInputElement | null>,
    customTextAreaRef?: React.RefObject<HTMLTextAreaElement | null>,
    isRawMarkdown: boolean = false // New parameter
  ) => {
    // Use the refs passed from the specific component (CommentInput or ReplyForm)
    // These refs are passed through FormattingToolbar
    const currentFileInputRef = customFileInputRef; // eslint-disable-line @typescript-eslint/no-unused-vars
    const currentTextAreaRef = customTextAreaRef;

    if (!currentTextAreaRef?.current) {
      console.warn("Text area ref not found for insertFormat. Ensure it's passed correctly from the calling component.");
      return;
    }
    const textArea = currentTextAreaRef.current;
    const start = textArea.selectionStart;
    const end = textArea.selectionEnd;
    const selectedText = textArea.value.substring(start, end);
    let prefix = "";
    let suffix = "";
    let replacement = ""; // Renamed from finalTextToInsert for clarity before switch

    if (isRawMarkdown) { // If raw markdown is provided
      replacement = formatOrMarkdown;
    } else {
      switch (formatOrMarkdown) {
        case "bold":
          prefix = "**";
          suffix = "**";
          break;
        case "italic":
          prefix = "_";
          suffix = "_";
          break;
        case "underline":
          prefix = "++";
          suffix = "++";
          break;
        case "strikethrough":
          prefix = "~~";
          suffix = "~~";
          break;
        case "code":
          if (selectedText.includes("\n")) { // Block code
            prefix = "```\n";
            suffix = "\n```";
          } else { // Inline code
            prefix = "`";
            suffix = "`";
          }
          break;
        case "quote": // Assuming 'quote' is for blockquote
          prefix = "> ";
          suffix = "";
          // If selected text spans multiple lines, prefix each line
          if (selectedText.includes("\n")) {
            replacement = selectedText.split("\n").map(line => prefix + line).join("\n");
          } else {
            // For single line, we'll use prefix and selectedText later
          }
          break;
        case "ul":
          prefix = "- ";
          suffix = "";
          if (selectedText.includes("\n")) {
            replacement = selectedText.split("\n").map(line => prefix + line).join("\n");
          }
          break;
        case "ol":
          // For OL, prefixing each line with "1. " might not be ideal if the user selects existing numbers.
          // A more robust solution would parse and re-number, or simply add "1. " to the first line.
          // For simplicity here, we'll apply to each line if multi-line.
          prefix = "1. ";
          suffix = "";
          if (selectedText.includes("\n")) {
            replacement = selectedText.split("\n").map((line, index) => `${index + 1}. ${line}`).join("\n");
          }
          break;
        case "spoiler":
          prefix = "||";
          suffix = "||";
          break;
        // Cases for "image", "gif", "mention" are handled by FormattingToolbar directly
        // or need specific logic here if they manipulate text.
        // For now, assuming they don't fall into this text manipulation.
        default:
          console.warn("Unknown format type for text manipulation:", formatOrMarkdown);
          // If it's an action like 'image' that doesn't manipulate text here, just return.
          // The FormattingToolbar should handle those actions (e.g., opening file dialog).
          if (["image", "gif", "mention"].includes(formatOrMarkdown)) {
            return;
          }
          return; // Or handle as an error
      }
    }

    let finalTextToInsert;
    if (replacement) { // If replacement was determined by a special case (blockquote, lists, raw markdown)
      finalTextToInsert = replacement;
    } else { // Standard prefix/suffix application
      finalTextToInsert = prefix + selectedText + suffix;
    }


    const newText =
      textArea.value.substring(0, start) +
      finalTextToInsert +
      textArea.value.substring(end);

    // Update the correct state
    // The `CommentInput` component should manage its own state for `commentText`.
    // `insertFormat` should ideally not directly call `setCommentText`.
    // Instead, `CommentInput` should pass a callback that updates its state.
    // However, to fix the immediate error and assuming `setCommentText` is for the main input:
    if (parentId) {
      // For replies, the textarea value is updated directly.
      // The respective ReplyForm should manage its own state and update it.
      // This direct manipulation is okay if the ReplyForm's textarea is uncontrolled
      // or if you manually trigger an update to its controlled state.
      textArea.value = newText;
      const event = new Event('input', { bubbles: true });
      textArea.dispatchEvent(event); // Helps if it's a controlled component listening to 'onInput' or 'onChange'
    } else {
      // For the main comment input:
      // CommentInput.tsx should be a controlled component.
      // By setting textArea.value and dispatching an 'input' event,
      // CommentInput's onChange handler will be triggered, updating its internal state.
      textArea.value = newText;
      const event = new Event('input', { bubbles: true });
      textArea.dispatchEvent(event);
    }

    textArea.focus();
    // Adjust cursor position
    if (isRawMarkdown || replacement) { // For raw markdown or when replacement string was used
        textArea.setSelectionRange(start + finalTextToInsert.length, start + finalTextToInsert.length);
    } else if (selectedText) { // Text was selected and wrapped
        textArea.setSelectionRange(start + prefix.length, start + prefix.length + selectedText.length);
    } else { // No text selected, just inserted prefix/suffix, cursor in middle
        textArea.setSelectionRange(start + prefix.length, start + prefix.length);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-3 sm:p-6 bg-background min-h-screen">
      {hasWebsiteRules && (
        <div className="bg-popover border border-popover-border rounded-lg shadow-md mb-6 flex items-center justify-between p-4">
          <span className="text-sm text-text-secondary">
            By commenting, you agree to abide by this website&apos;s rules.
          </span>
          <button
            className="ml-4 bg-primary text-primary-foreground py-1 px-3 rounded hover:opacity-90 transition-colors text-xs font-medium"
            onClick={() => {
                const websiteId = decoded_comment_section_id.split('$$$<<<>>>...')[0];
              const rulesUrl = `${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/rules/${websiteId}`;
              window.open(rulesUrl, '_blank', 'noopener,noreferrer');
            }}
            type="button"
          >
            View Rules
          </button>
        </div>
      )}

      <CommentHeader
        commentCount={commentsCounter}
        sortBy={sortBy}
        setSortBy={handleSortChange}
        defaultTheme={defaultTheme}
      />

      {userData?.isBanned ? (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-lg shadow-md mb-6">
          <h2 className="text-xl font-bold mb-2">🚫 Sorry, you don&apos;t have access to this comment section right now.</h2>
          <p className="text-sm">
            Banned by:{" "}
            <a
              href={`/u/${userData?.banInfo?.issued_by?.user_name}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              @{userData?.banInfo?.issued_by?.user_display_name}
            </a>
          </p>
          <p className="text-sm">
            Ban expires:{" "}
            {userData?.banInfo?.unban_at === null
              ? "Never"
              : new Date(userData?.banInfo?.unban_at || "").toLocaleString(undefined, {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  timeZoneName: "short",
                })}
          </p>
          <p className="text-sm">Reason: {userData?.banInfo?.reason}</p>
        </div>
      ) : isCommentSectionLocked && !userData?.isModerator? (
        <div className="bg-popover border border-popover-border rounded-lg shadow-md mb-6 overflow-hidden">
          <div className="bg-danger-soft-bg px-4 py-2.5 border-b border-danger-border flex items-center gap-2">
            <RiLockLine className="h-5 w-5 text-danger-icon shrink-0" aria-hidden="true" />
            <span className="text-sm font-semibold text-danger-soft-text">
              Comments Locked
            </span>
          </div>
          <div className="p-4">
            <p className="text-sm text-text-secondary">
              This comment section has been temporarily disabled by a Moderator. New comments cannot be added at this time.
            </p>
          </div>
        </div>
      ) : (
        <CommentInput
          onSubmit={handleSubmit}
          insertFormat={insertFormat}
          userData={userData}
          setHasAttachmentMainComment={setHasAttachmentMainComment}
          hasAttachmentMainComment={hasAttachmentMainComment}
          selectedGif={selectedGif}
          setSelectedGif={setSelectedGif}
          isGifPickerOpen={isGifPickerOpen}
          setIsGifPickerOpen={setIsGifPickerOpen}
          gifResults={gifResults}
          setGifResults={setGifResults}
          selectedImage={selectedImage}
          setSelectedImage={setSelectedImage}
          mentionableUsers={mentionableUsers}
          setMentionableUsers={setMentionableUsers}
        />
      )}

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

            {/* If user is a Mod, display a button to lock the comment section. */}
            {userData && userData.isModerator && (
              <LockSection sectionId={decoded_comment_section_id} userData={userData} isCommentSectionLocked={isCommentSectionLocked} />
            )}


            {haveHighlightedComment && highlightedCommentObj !== null && (
              <div className="bg-popover border border-popover-border rounded-lg shadow-md mb-6 overflow-hidden">
                <div className="bg-[var(--color-share-bg-soft)] px-4 py-2.5 border-b border-[var(--color-share-border)] flex items-center gap-2">
                  <RiShareLine className="h-5 w-5 text-[var(--color-share-icon)]" aria-hidden="true" />
                  <span className="text-sm font-semibold text-[var(--color-share-text-primary)]">
                    Shared with You
                  </span>
                </div>
                <div className="p-4">
                  <CommentPreview comment={highlightedCommentObj} mods={mods} mentionableUsers={mentionableUsers} />
                </div>
              </div>
            )}
            {pinnedComment && pinnedComment !== null && (
              <div className="bg-popover border border-popover-border rounded-lg shadow-md mb-6 overflow-hidden">
                <div className="bg-[var(--color-info-bg-soft)] px-4 py-2.5 border-b border-[var(--color-info-border)] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <RiPushpinLine className="h-5 w-5 text-[var(--color-info-icon)]" aria-hidden="true" />
                    <span className="text-sm font-semibold text-[var(--color-info-text-primary)]">
                      Pinned by Moderator
                    </span>
                  </div>
                  {userData?.isModerator && (
                    <button
                      onClick={handleUnpin}
                      className="text-xs font-medium text-text-secondary hover:text-primary px-2 py-1 rounded hover:bg-foreground-hover transition-colors"
                      title="Remove Pin"
                    >
                      Remove Pin
                    </button>
                  )}
                </div>
                <div className="p-4">
                  <CommentPreview comment={pinnedComment} mods={mods} mentionableUsers={mentionableUsers} />
                </div>
              </div>
            )}
            <CommentList
              comments={comments}
              replyingTo={replyingTo}
              setReplyingTo={setReplyingTo}
              handleSubmit={handleSubmit}
              insertFormat={insertFormat}
              isSortTransitioning={isSortTransitioning}
              sortKey={sortBy}
              commentSectionId={decoded_comment_section_id}
              userData={userData}
              setHasAttachmentMainComment={setHasAttachmentMainComment}
              hasAttachmentMainComment={hasAttachmentMainComment}
              errorWhenSubmitting={errorWhenSubmitting}
              editingId={editingId}
              setEditingId={setEditingId}
              setComments={setComments}
              setErrorWhenSubmitting={setErrorWhenSubmitting}
              whichErrorComment={whichCommentError}
              setWhichErrorComment={setWhichCommentError}
              setPinnedComment={setPinnedComment}
              mods={mods}
              mentionableUsers={mentionableUsers}
              setMentionableUsers={setMentionableUsers}
              setCommentsFromThread={setCommentsFromThread}
              isCommentSectionLocked={isCommentSectionLocked}
            />
          </motion.div>
        </AnimatePresence>
      )}


      <ToastContainer
        position="bottom-right"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick={false}
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme={toastTheme}
        transition={Bounce}
      />

    </div>
  );
}
