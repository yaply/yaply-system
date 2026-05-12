"use client";
import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  Suspense,
  useRef,
} from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Comment as CommentType, GifResult } from "./types";
import { UserData as UserDataType } from "./types";
import { CommentHeader } from "./components/CommentHeader";
import { CommentInput } from "./components/CommentInput";
import CommentList from "./components/CommentList";
import CommentPreview from "./components/CommentPreview";
import { sanitizeComment } from "./hooks/useSanitizeComment";
import { Bounce, ToastContainer } from "react-toastify";
import LockSection from "./components/LockSection";
import { RiPushpinLine, RiLockLine, RiShareLine } from "react-icons/ri";
import { ThemeProvider } from "./context/ThemeContext";
import StorageAccessPrompt from "./components/StorageAccessComponent";
import { AlertTriangle, X } from "lucide-react";
import { Turnstile, TurnstileInstance } from "@marsidev/react-turnstile";
import { usePathname } from "next/navigation";

function CommentsEmbedContent() {
  const pathname = usePathname();

  const [isLoading, setIsLoading] = useState(true);
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState("best");
  const [isSorted, setIsSorted] = useState(false);
  const [preventSortOnNextUpdate, setPreventSortOnNextUpdate] = useState(false);
  const [comments, setComments] = useState<CommentType[]>([]);
  const [commentsCounter, setCommentsCounter] = useState(0);
  const [isSortTransitioning, setIsSortTransitioning] = useState(false);
  const [userData, setUserData] = useState<UserDataType | null>(null);
  const [haveHighlightedComment, setHaveHighlightedComment] = useState(false);
  const [pinnedComment, setPinnedComment] = useState<CommentType | null>(null);
  const [highlightedCommentObj, setHighlightedCommentObj] =
    useState<CommentType | null>(null);
  const [hasAttachmentMainComment, setHasAttachmentMainComment] =
    useState<boolean>(false);
  const [errorWhenSubmitting, setErrorWhenSubmitting] = useState<string | null>(
    null
  );
  const [whichCommentError, setWhichCommentError] = useState<number | null>(
    null
  );
  const [mods, setMods] = useState<string[]>([]); // Store moderators
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);
  const [mentionableUsers, setMentionableUsers] = useState<string[]>([]); // Store mentionable users in format UserDisplayName:::UserName:::UserProfilePic:::UUID
  const [commentsFromThread, setCommentsFromThread] = useState<CommentType[]>(
    []
  );
  const [isCommentSectionLocked, setIsCommentSectionLocked] =
    useState<boolean>(false);

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [selectedGif, setSelectedGif] = useState<string | null>(null); // Stores GIF URL
  const [isGifPickerOpen, setIsGifPickerOpen] = useState(false);
  const [gifResults, setGifResults] = useState<GifResult[]>([]);

  const [editingId, setEditingId] = useState<number | null>(null);

  const [defaultTheme, setDefaultTheme] = useState<string>("dark");

  const [hasWebsiteRules, setHasWebsiteRules] = useState<boolean>(false);

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
  const TURNSTILE_ENABLED = false;
  const [offset, setOffset] = useState<number>(200); // Use state instead of letting variable

  const[pinnedCommentId, setPinnedCommentId] = useState<number | null>(null);

  const searchParams = useSearchParams();
  const comment_section_id = searchParams.get("comment_section_id") || "";
  const decoded_comment_section_id = comment_section_id
    ? decodeURIComponent(comment_section_id)
    : "";

  // TURNSTILE STUFF
  const turnstileRef = useRef<TurnstileInstance>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  useEffect(() => {
    if (!TURNSTILE_ENABLED) return;
    turnstileRef.current?.execute();
  }, [pathname]);

  const [tokenTimestamp, setTokenTimestamp] = useState<number | null>(null);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const { access_token, refresh_token } = event.data || {};

      if (access_token && refresh_token) {

        // Store tokens
        localStorage.setItem("access_token", access_token);
        localStorage.setItem("refresh_token", refresh_token);

        window.location.reload();
      }
    };

    window.addEventListener("message", handleMessage);
  }, []);

  // fetch user settings and store them
  const [allowAttachments, setAllowAttachments] = useState<boolean>(true);
  const [allowUpvoting, setAllowUpvoting] = useState<boolean>(true);
  const [timeRemainingUntilAbleToUpvote, setTimeRemainingUntilAbleToUpvote] =
    useState<string>("");
  const [attachmentsDisabledGlobally, setAttachmentsDisabledGlobally] =
    useState<boolean>(false);
  const [
    timeRemainingUntilAbleToPostAttachments,
    setTimeRemainingUntilAbleToPostAttachments,
  ] = useState<string>("");
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [
    canPostCommentsBecauseOfAccountAgeRequirement,
    setCanPostCommentsBecauseOfAccountAgeRequirement,
  ] = useState<boolean>(true);
  const [
    timeRemainingUntilAbleToPostCommentsBecauseOfAccountAgeRequirement,
    setTimeRemainingUntilAbleToPostCommentsBecauseOfAccountAgeRequirement,
  ] = useState<string>("");

  const [shouldShowRestrictedWarning, setShouldShowRestrictedWarning] =
    useState<boolean>(false);

  const [showPopupForRestrictions, setShowPopupForRestrictions] =
    useState<boolean>(false);

  useEffect(() => {
    if (!memberSince) return;

    let isMounted = true;

    const fetchSettingsAndSetThem = async () => {
      try {
        const accessToken = localStorage.getItem("access_token");
        if (!accessToken) return;

        let trigger_refresh = false;
        const websiteId = decoded_comment_section_id.split("$$$<<<>>>...")[0];
        const response = await fetch(
          `${backendUrl}/api/website/settings/fetch_public?website_id=${encodeURIComponent(
            websiteId
          )}`,
          {
            method: "GET",
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );

        if (!response.ok)
          return console.error(
            "Failed to fetch settings:",
            response.statusText
          );
        const data = await response.json();

        const memberSinceDate = new Date(parseInt(memberSince) * 1000);
        const userSinceDate = new Date(parseInt(data.user_since) * 1000);
        const now = Date.now();

        const diffMs = now - memberSinceDate.getTime();
        const diffMsUserCreation = now - userSinceDate.getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);
        const diffDaysUserCreation = diffMsUserCreation / (1000 * 60 * 60 * 24);

        const formatRemainingTime = (ms: number) => {
          const totalSeconds = Math.max(0, Math.floor(ms / 1000));
          const days = Math.floor(totalSeconds / (3600 * 24));
          const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
          const minutes = Math.floor((totalSeconds % 3600) / 60);
          const parts = [];
          if (days > 0) parts.push(`${days} day${days > 1 ? "s" : ""}`);
          if (hours > 0) parts.push(`${hours} hour${hours > 1 ? "s" : ""}`);
          if (minutes > 0)
            parts.push(`${minutes} minute${minutes > 1 ? "s" : ""}`);
          return parts.length > 0 ? parts.join(", ") : "less than a minute";
        };

        // === Upvote logic ===
        const minDaysForUpvote =
          data.minimum_member_age_for_upvoting_in_days || 0;
        if (diffDays >= minDaysForUpvote) {
          isMounted && setAllowUpvoting(true);
          isMounted && setTimeRemainingUntilAbleToUpvote("");
        } else {
          isMounted && setAllowUpvoting(false);
          trigger_refresh = true;
          const remainingMs = minDaysForUpvote * 24 * 60 * 60 * 1000 - diffMs;
          isMounted &&
            setTimeRemainingUntilAbleToUpvote(formatRemainingTime(remainingMs));
        }

        // === Attachments logic ===
        const allowAttachmentsGlobal = data.allow_attachments;
        const minDaysForAttachments =
          data.minimum_member_age_for_attachments_in_days || 0;
        if (allowAttachmentsGlobal === false) {
          trigger_refresh = true;
          isMounted && setAllowAttachments(false);
          isMounted && setAttachmentsDisabledGlobally(true);
          isMounted && setTimeRemainingUntilAbleToPostAttachments("");
        } else if (diffDays >= minDaysForAttachments) {
          isMounted && setAllowAttachments(true);
          isMounted && setAttachmentsDisabledGlobally(false);
          isMounted && setTimeRemainingUntilAbleToPostAttachments("");
        } else {
          trigger_refresh = true;
          isMounted && setAllowAttachments(false);
          isMounted && setAttachmentsDisabledGlobally(false);
          const remainingMs =
            minDaysForAttachments * 24 * 60 * 60 * 1000 - diffMs;
          isMounted &&
            setTimeRemainingUntilAbleToPostAttachments(
              formatRemainingTime(remainingMs)
            );
        }

        // === Account age requirement ===
        const minDaysForAccountAge = data.minimum_account_age_in_days || 0;
        if (minDaysForAccountAge > 0) {
          if (diffDaysUserCreation >= minDaysForAccountAge) {
            isMounted && setCanPostCommentsBecauseOfAccountAgeRequirement(true);
          } else {
            trigger_refresh = true;
            isMounted &&
              setCanPostCommentsBecauseOfAccountAgeRequirement(false);
            const remainingMs =
              minDaysForAccountAge * 24 * 60 * 60 * 1000 - diffMsUserCreation;
            const formatted = formatRemainingTime(remainingMs);
            setTimeRemainingUntilAbleToPostCommentsBecauseOfAccountAgeRequirement(
              (prev) => (prev !== formatted ? formatted : prev)
            );
          }
        } else {
          isMounted && setCanPostCommentsBecauseOfAccountAgeRequirement(true);
        }

        if (trigger_refresh) isMounted && setShouldShowRestrictedWarning(true);
      } catch (err) {
        console.error("Error fetching or processing settings:", err);
      }
    };

    fetchSettingsAndSetThem();

    return () => {
      isMounted = false;
    };
  }, [memberSince]);

  /*requestLoginRedirect(loginUrl: string) {
      // Send a message to parent Yaply object
      window.parent.postMessage(
          {
              type: "OPEN_POPUP",
              url: loginUrl
          },
          "*" // parent origin — can tighten to specific domain
      );
  }

  useEffect(() => {
    // POST TO THE window.top example message test
    try {
      requestLoginPopup("https://embed.yaply.chat/auth/login");
    } catch (error) {
      console.error("Failed to postMessage to parent:", error);
    }
  }, []);*/

  const handleFetchGifs = useCallback(async (query: string) => {
    const apiKey = process.env.NEXT_PUBLIC_TENOR_API_KEY;

    if (!apiKey) {
      console.error("Tenor API key is missing");
      setGifResults([]);
      return;
    }

    const endpoint = query
      ? `https://tenor.googleapis.com/v2/search?q=${query}&key=${apiKey}&limit=20`
      : `https://tenor.googleapis.com/v2/featured?key=${apiKey}&limit=20`;

    try {
      const res = await fetch(endpoint);

      if (!res.ok) {
        console.error("Tenor API response not ok:", res.status, res.statusText);
        setGifResults([]);
        return;
      }

      const data = await res.json();
      setGifResults(data.results || []);
    } catch (error) {
      console.error("Error fetching GIFs:", error);
      setGifResults([]);
    }
  }, []);

  const refreshAccessToken = useCallback(async () => {
    try {
      const refreshToken = localStorage.getItem("refresh_token");
      if (!refreshToken) {
        return false;
      }

      const response = await fetch(`${backendUrl}/api/auth/refresh`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${refreshToken}`,
        },
      });

      if (!response.ok) {
        return false;
      }

      const data = await response.json();
      if (data.access_token) {
        localStorage.setItem("access_token", data.access_token);
        return true;
      }

      return false;
    } catch (error) {
      console.error("Error refreshing access token:", error);
      return false;
    }
  }, [backendUrl]);

  const [toastTheme, setToastTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const currentTheme = document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";
    setToastTheme(currentTheme);

    // Optional: Listen for theme changes if your app supports live theme switching
    const observer = new MutationObserver(() => {
      setToastTheme(
        document.documentElement.classList.contains("dark") ? "dark" : "light"
      );
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  const loadUserData = useCallback(async () => {
    try {
      const accessToken = localStorage.getItem("access_token");
      if (!accessToken) {
        setUserData(null);
        return;
      }

      const response = await fetch(`${backendUrl}/api/user/me`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Referer": decodeURIComponent(window.location.href),
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          comment_section_id: comment_section_id,
        }),
      });

      if (!response.ok) {
        console.log("Token expired, attempting to refresh...");
        const tokenRefreshed = await refreshAccessToken();
        if (tokenRefreshed) {
          return loadUserData();
        } else {
          console.log("Failed to refresh token");
          setUserData(null);
          return;
        }
      }

      const data = await response.json();
      setUserData(data);
    } catch (error) {
      console.error("Error loading user data:", error);
      setUserData(null);
    }
  }, [backendUrl, comment_section_id, refreshAccessToken]);

  useEffect(() => {
    loadUserData();
  }, [loadUserData]);

  const sort = searchParams.get("sort") || undefined;
  const highlightedComment = searchParams.get("highlight") || undefined; // TEMPORARY

  // We'll check for required fields later, after defining all hooks

  // Memoize the buildCommentTree function to avoid recalculation on every render
  const buildCommentTree = useCallback(
    (comments: CommentType[]): CommentType[] => {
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
          const mentionRegex = /@(\w+)/g;
          const updatedContent = comment.content.replace(
            mentionRegex,
            (match, username) => {
              const user = mentionableUsers.find((user) => {
                const [, userName] = user.split(":::");
                return userName === username;
              });

              if (user) {
                const [displayName, userName, , UUID] = user.split(":::");
                if (comment.mentions) comment.mentions.push(UUID);
                // Add the UUID to the mentions array
                else comment.mentions = [UUID]; // Initialize the mentions array if it doesn't exist
                return `<a href="/u/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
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
      });

      const result: CommentType[] = [];

      comments.forEach((comment) => {
        if (
          comment.parent_comment_id !== null &&
          comment.parent_comment_id !== undefined
        ) {
          // This comment has a parent, so add it to the parent's replies
          const parent = map.get(comment.parent_comment_id);
          if (parent) {
            parent.replies.push(map.get(comment.id) as CommentType);
          }
        } else {
          // This is a top-level comment (no parent)
          result.push(map.get(comment.id) as CommentType);
        }
      });

      return result;
    },
    [mentionableUsers, userData]
  ); // Only depends on mentionableUsers for mention processing

  // Separate effect to handle highlighted comments (moved out of buildCommentTree)
  useEffect(() => {
    const findHighlightedComment = (
      commentList: CommentType[]
    ): CommentType | null => {
      for (const comment of commentList) {
        if (comment.isHighlighted) {
          return comment;
        }
        if (comment.replies && comment.replies.length > 0) {
          const found = findHighlightedComment(comment.replies);
          if (found) return found;
        }
      }
      return null;
    };

    const highlighted = findHighlightedComment(comments);
    if (highlighted) {
      setHighlightedCommentObj(highlighted);
      setHaveHighlightedComment(true);
    }
  }, [comments]);

  useEffect(() => {
    setIsLoading(true);

    // Fetch comments from the backend if required fields are provided
    if (decoded_comment_section_id && sort) {
      setSortBy(sort.toLowerCase());

      const fetchComments = async () => {
        try {
          // Create the query parameters string
          const params = new URLSearchParams({
            comment_section_id: encodeURIComponent(decoded_comment_section_id),
            sort: sort.toLowerCase(),
            highlightComment: highlightedComment || "null",
          }).toString();

          // Construct the full URL with query parameters
          const url = `${backendUrl}/api/comments/get_comments?${params}`;

          let userIp = "";
          try {
            const ipRes = await fetch("https://api.ipify.org?format=json");
            if (ipRes.ok) {
              const ipData = await ipRes.json();
              userIp = ipData.ip;
            }
          } catch {
            // If failed, leave userIp as empty string
          }

          const accessToken = localStorage.getItem("access_token");
          const headers: Record<string, string> = {
            "Content-Type": "application/json",
            "X-Forwarded-For": userIp,
          };

          if (accessToken) {
            headers["Authorization"] = `Bearer ${accessToken}`;
          }

          const response = await fetch(url, {
            method: "GET",
            headers,
          });

          if (!response.ok) {
            // TODO: Proper error handling
            throw new Error("Failed to fetch comments");
          }

          const data = await response.json();
          const commentsWithReplies = buildCommentTree(data.data.comments);
          setComments(commentsWithReplies);
          setCommentsCounter(data.data.comments_count || 0);
          setMods(data.data.mods || []); // Store moderators
          setIsCommentSectionLocked(data.data.is_locked);
          setHasWebsiteRules(data.data.has_rules || false);
          setMemberSince(data.data.user_member_since ?? null);
          setPinnedCommentId(data.data.pinned_comment_id || null);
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
    } else {
      setIsLoading(false);
    }
  }, [
    backendUrl,
    decoded_comment_section_id,
    highlightedComment,
    sort,
    buildCommentTree,
  ]); // Added buildCommentTree back

  useEffect(() => {
    const handleClickOutside = () => {
      // Comment dropdown is now managed by child components
      // No need to manage activeDropdown state at this level
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Memoize sorting functions to avoid recreating them on every render
  const sortingFunctions = useMemo(
    () => ({
      best: (a: CommentType, b: CommentType) => b.relevance - a.relevance,
      newest: (a: CommentType, b: CommentType) =>
        Number(b.commented_time) * 1000 - Number(a.commented_time) * 1000,
      oldest: (a: CommentType, b: CommentType) =>
        Number(a.commented_time) * 1000 - Number(b.commented_time) * 1000,
    }),
    []
  );

  useEffect(() => {
    // Skip sorting if the comments are already sorted or if comments haven't changed
    if (isSorted || comments.length === 0) return;

    // Skip sorting if we just added a new comment optimistically
    if (preventSortOnNextUpdate) {
      setPreventSortOnNextUpdate(false);
      return;
    }
    const sortedComments = [...comments]; // Copy the comments to avoid mutating the original array

    const sortFunction =
      sortingFunctions[sortBy as keyof typeof sortingFunctions];
    if (sortFunction) {
      sortedComments.sort(sortFunction);
    }

    setComments(sortedComments); // Update the comments state with the sorted comments
    setIsSorted(true); // Mark as sorted once done
  }, [sortBy, isSorted, sortingFunctions, preventSortOnNextUpdate, comments]); // Added comments back but kept preventSortOnNextUpdate logic

  // Define fetchMoreComments early to avoid reference issues
  const fetchMoreComments = useCallback(async () => {
    // If required fields are not provided, stop loading and do nothing.
    if (!decoded_comment_section_id || !sort) {
      return;
    }

    try {
      // Create the query parameters string
      const params = new URLSearchParams({
        comment_section_id: encodeURIComponent(decoded_comment_section_id),
        sort: sort.toLowerCase(),
        highlightComment: highlightedComment || "null",
        offset: String(offset),
      }).toString();

      // Construct the full URL with query parameters
      const url = `${backendUrl}/api/comments/get_comments?${params}`;

      const accessToken = localStorage.getItem("access_token");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
      }

      const response = await fetch(url, {
        method: "GET",
        headers,
      });

      if (!response.ok) {
        throw new Error("Failed to fetch comments");
      }

      const data = await response.json();

      if (data.data.comments.length === 0) {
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

      // Use callback version to avoid dependency on comments state
      setComments((prevComments) => {
        const allComments: CommentType[] = [
          ...prevComments,
          ...(data.data.comments as CommentType[]),
        ];
        const commentsWithReplies = buildCommentTree(allComments);
        return [...prevComments, ...commentsWithReplies];
      });
    } catch (error) {
      console.error("Error fetching comments:", error);
    } finally {
      setIsLoading(false);
    }
  }, [
    backendUrl,
    decoded_comment_section_id,
    highlightedComment,
    offset,
    sort,
    buildCommentTree,
  ]); // Added buildCommentTree back

  // Function to handle sorting action
  const handleSortChange = useCallback(
    (newSort: string) => {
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
    },
    [sortBy]
  );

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
          setOffset((prevOffset) => prevOffset + 10);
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

  // fetchMoreComments is now declared earlier with useCallback

  // THIS IS FOR COMMUNICATION BETWEEN THE EMBED SCRIPT AND THE FRONTEND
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

  const handleSubmit = (text: string, parentId: number | null = null) => {
    let selectedImage: File | string | null = null;
    let imageIsSpoiler: boolean = false;
    let hasGifAttached: boolean = false;
    // Check if parentId is null

    let parentCommentUserIdForThreads: string | null = null;
    let parentCommentUserDisplayNameForThreads: string | null = null;
    let parentCommentUserNameForThreads: string | null = null; // <-- Add this
    commentsFromThread.forEach((element) => {
      if (element.id === parentId && element.commenter) {
        // Ensure commenter object exists
        console.debug("[TEST COMMENT NOT POSTING] Found parent comment in commentsFromThread: ", element);
        parentCommentUserIdForThreads = element.commenter.user_id;
        parentCommentUserDisplayNameForThreads =
          element.commenter.user_display_name;
        parentCommentUserNameForThreads = element.commenter.user_name; // <-- Extract user_name
      }
    });

    if (parentId === null) {
      // Attempt to extract an optional image from the main comment input
      const attachmentMainDiv = document.getElementById("attachment_main");
      const fileInput = attachmentMainDiv?.querySelector(
        "input[type='file']"
      ) as HTMLInputElement | null;
      const gifElement = attachmentMainDiv?.querySelector("img");
      const gif = gifElement ? gifElement.src : null;

      if (fileInput && fileInput.files && fileInput.files.length > 0) {
        selectedImage = fileInput.files[0];

        // Check if the image is marked as a spoiler
        const isSpoiler = fileInput?.dataset.spoiler === "true";
        imageIsSpoiler = isSpoiler || false;

        // Clear the attachment from the input field after selecting the image
        fileInput.value = "";
      } else if (gif) {
        selectedImage = gif;

        const isSpoiler = gifElement?.dataset.spoiler === "true";
        imageIsSpoiler = isSpoiler || false;

        if (fileInput) fileInput.value = "";
        setSelectedGif(null);

        hasGifAttached = true;

      }
    } else {
      // Attempt to extract an optional image from the reply comment input
      const attachmentReplyDiv = document.getElementById("attachment_reply");
      const fileInput = attachmentReplyDiv?.querySelector(
        "input[type='file']"
      ) as HTMLInputElement | null;
      const gifElement = attachmentReplyDiv?.querySelector("img");
      const gif = gifElement ? gifElement.src : null;

      if (fileInput && fileInput.files && fileInput.files.length > 0) {
        selectedImage = fileInput.files[0];

        // Check if the image is marked as a spoiler
        const isSpoiler = fileInput?.dataset.spoiler === "true";
        imageIsSpoiler = isSpoiler || false;

        // Clear the attachment from the input field after selecting the image
        fileInput.value = "";
      } else if (gif) {
        selectedImage = gif;

        const isSpoiler = gifElement?.dataset.spoiler === "true";
        imageIsSpoiler = isSpoiler || false;

        if (fileInput) fileInput.value = "";
        setSelectedGif(null);

        hasGifAttached = true;

      }
    }

    if (!text.trim() && !selectedImage) {
      console.debug("[TEST COMMENT NOT POSTING] Aborting handleSubmit — empty text AND no selected image. text length:", text.length, "selectedImage:", selectedImage);
      return;
    }

    // Find parent comment to get author information
    let parentAuthor: string | undefined;

    console.debug("[TEST COMMENT NOT POSTING] Creating newComment: parentId=", parentId, "text=", text, "selectedImage type=", selectedImage instanceof File ? "file" : typeof selectedImage, "userData=", userData);
    // Create a new comment object (temporary ID before submission)
    const newComment: CommentType = {
      id: Date.now(),
      commenter: {
        user_id: userData?.userId || "",
        user_name: userData?.userName || "",
        user_display_name: userData?.userDisplayName || "",
        user_pfp: userData?.userPfp || "",
        user_bio: userData?.userBio || "",
        has_colored_name_effect: userData?.has_colored_name_effect || false,
        name_color: userData?.name_color || null,
        glow_color: userData?.glow_color || null,
        glow_enabled: userData?.glow_enabled || false,
        glow_animation: userData?.glow_animation || null,
        enable_name_effect: userData?.enable_name_effect || false,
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
      attachment:
        selectedImage instanceof File
          ? URL.createObjectURL(selectedImage)
          : selectedImage,
      attachment_is_spoiler: imageIsSpoiler,
      is_edited: false,
      comment_section_id: decoded_comment_section_id,
      is_deleted: false,
    };

    if (parentId) {
      console.debug("[TEST COMMENT NOT POSTING] Reply flow: parentId present =", parentId);
      // If replying to a comment
      setComments((prevComments) => {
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
                },
              };
              console.debug("[TEST COMMENT NOT POSTING] findAndAddReply matched parent", c.id, " — adding new reply with id", newReply.id);
              

              parentAuthor = c.commenter?.user_id || undefined;

              return {
                ...c,
                replies: [newReply, ...c.replies],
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
        // Reply text is managed by child components
      }
    } else {
      console.debug("[TEST COMMENT NOT POSTING] New top-level comment. Adding optimistic newComment with id:", newComment.id);
      // If adding a new top-level comment, add it to the top
      // New comments should appear at the top regardless of sort order for immediate feedback
      setComments((prev) => [newComment, ...prev]);
      setPreventSortOnNextUpdate(true); // Prevent immediate re-sorting
    }

    // Submit the comment to the backend
    const submitComment = async () => {
      console.debug("[TEST COMMENT NOT POSTING] submitComment started — newComment id:", newComment.id, "tokenTimestamp:", tokenTimestamp, "turnstileToken:", turnstileToken, "backendUrl:", backendUrl);
      try {
        let token: string | null = null;

        if (TURNSTILE_ENABLED) {
          token = turnstileToken;

          const expired =
            !tokenTimestamp || Date.now() - tokenTimestamp > 100 * 1000;

          if (!token || expired) {
            console.debug("[TEST COMMENT NOT POSTING] No token or token expired. Resetting/executing Turnstile...");

            turnstileRef.current?.reset();
            turnstileRef.current?.execute();

            const newToken = await new Promise<string | null>((resolve) => {
              const timeout = setTimeout(() => {
                console.error("[TEST COMMENT NOT POSTING] Turnstile token timeout.");
                resolve(null);
              }, 8000);

              const check = () => {
                const currentToken = turnstileRef.current?.getResponse?.();

                if (currentToken) {
                  clearTimeout(timeout);
                  resolve(currentToken);
                  return;
                }

                setTimeout(check, 50);
              };

              check();
            });

            token = newToken;
          }

          if (!token) {
            console.error("[TEST COMMENT NOT POSTING] ❌ Failed to get Turnstile token — aborting fetch");
            return;
          }
        } else {
          console.warn("[comments] Turnstile frontend is temporarily disabled.");
        }

        console.debug("[TEST COMMENT NOT POSTING] parentAuthor before filling =", parentAuthor);
        if (!parentAuthor || parentAuthor === "") {
          // This logic might need review if parentAuthor is only a UUID
          newComment.replying_to = {
            user_id: parentCommentUserIdForThreads, // Already potentially null from extraction
            user_display_name: parentCommentUserDisplayNameForThreads, // Already potentially null
            user_name: parentCommentUserNameForThreads, // <-- Add this
          };
          console.debug("[TEST COMMENT NOT POSTING] parentAuthor filled from thread: ", newComment.replying_to);
          // Ensure parentAuthor is set correctly if it's just the ID
          if (parentCommentUserIdForThreads) {
            parentAuthor = parentCommentUserIdForThreads;
          }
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

        if (TURNSTILE_ENABLED && token) {
          formData.append("turnstile_token", token);
        }

        const accessToken = localStorage.getItem("access_token");
        console.debug("[TEST COMMENT NOT POSTING] accessToken present?", !!accessToken);
        const headers: Record<string, string> = {};

        if (accessToken) {
          headers["Authorization"] = `Bearer ${accessToken}`;
        }

        // Log request details
        const url = `${backendUrl}/api/comments/add_comment`;
        console.debug('[TEST COMMENT NOT POSTING] ABOUT TO SEND POST:', { url, headers, formDataKeys: Array.from((formData as any).keys ? (formData as any).keys() : []) });

        const response = await fetch(url, {
          method: "POST",
          headers,
          body: formData,
        });

        console.debug('[TEST COMMENT NOT POSTING] Received response status:', response.status);
        if (!response.ok) {
          let error_message: string = "Your comment was not submitted.";
          try {
            const data = await response.json();
            error_message += " " + data.message;
            newComment.error = error_message;
            const unixTimestamp = Math.floor(Date.now() / 1000).toString();
            setErrorWhenSubmitting(
              `${error_message} (Timestamp: ${unixTimestamp})`
            );
            setWhichCommentError(newComment.id);
            console.log("Error submitting comment:", newComment.error);
          } catch {
            error_message += " Unknown error. Contact support.";
            newComment.error = error_message;
            const unixTimestamp = Math.floor(Date.now() / 1000).toString();
            setErrorWhenSubmitting(
              `${error_message} (Timestamp: ${unixTimestamp})`
            );
            setWhichCommentError(newComment.id);
            console.log("Error submitting comment:", newComment.error);
          }

          throw new Error();
        }

        const data = await response.json();
        console.debug('[TEST COMMENT NOT POSTING] Received response JSON:', data);

        console.debug('[TEST COMMENT NOT POSTING] Updating comments state with backend response data.id=', data?.data?.id);
        setComments((prevComments) => {
          const updatedComments = prevComments.map((c, i) => {
            // --- CASE 1: Direct match with newComment ---
            if (c.id === newComment.id) {
              let updatedContent = c.content;

              if (updatedContent) {
                const mentionRegex = /@(\w+)/g;
                updatedContent = updatedContent.replace(
                  mentionRegex,
                  (match, username) => {
                    const user = mentionableUsers.find((user) => {
                      const [, userName] = user.split(":::");
                      return userName === username;
                    });

                    if (user) {
                      const [displayName, userName, , UUID] = user.split(":::");
                      if (c.mentions) {
                        c.mentions.push(UUID);
                      } else {
                        c.mentions = [UUID];
                      }

                      return `<a href="/u/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
                    }

                    console.warn("⚠️ Mentioned user not found:", username);
                    return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`;
                  }
                );
              }

              const sanitized = updatedContent
                ? sanitizeComment(updatedContent)
                : null;

              const updatedComment = {
                ...c,
                content: sanitized,
                id: data.data.id, // backend ID
                attachment: data.data.attachment,
                commenter_id: data.data.commenter_id,
                commenter: {
                  user_id: userData?.userId || "",
                  user_name: userData?.userName || "",
                  user_display_name: userData?.userDisplayName || "",
                  user_pfp: userData?.userPfp || "",
                  user_bio: userData?.userBio || "",
                  has_colored_name_effect:
                    userData?.has_colored_name_effect || false,
                  name_color: userData?.name_color || null,
                  glow_color: userData?.glow_color || null,
                  glow_enabled: userData?.glow_enabled || false,
                  glow_animation: userData?.glow_animation || null,
                },
              };

              return updatedComment;
            }

            // --- CASE 2: Check for replies (nested comments) ---
            if (c.replies.length > 0) {

              const updatedReplies = c.replies.map((r, j) => {

                // Direct child (nested level 1)
                if (r.id === newComment.id) {
                  let updatedContentReply = r.content;

                  if (updatedContentReply) {
                    const mentionRegex = /@(\w+)/g;
                    updatedContentReply = updatedContentReply.replace(
                      mentionRegex,
                      (match, username) => {
                        const user = mentionableUsers.find((user) => {
                          const [, userName] = user.split(":::");
                          return userName === username;
                        });

                        if (user) {
                          const [displayName, userName, , UUID] = user.split(":::");
                          if (c.mentions) {
                            c.mentions.push(UUID);
                          } else {
                            c.mentions = [UUID];
                          }

                          return `<a href="/u/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
                        }

                        console.warn("⚠️ Mentioned user not found:", username);
                        return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`;
                      }
                    );
                  }

                  const sanitized = updatedContentReply
                    ? sanitizeComment(updatedContentReply)
                    : null;

                  const updatedReply = {
                    ...r,
                    id: data.data.id,
                    content: sanitized,
                    attachment: data.data.attachment,
                  };
                  return updatedReply;
                }

                // --- CASE 3: Check for replies of replies (nested level 2) ---
                if (r.replies && r.replies.length > 0) {

                  const updatedLevel2Replies = r.replies.map((rr, k) => {
                    if (rr.id === newComment.id) {
                      let updatedContentReply2 = r.content;

                      if (updatedContentReply2) {
                        const mentionRegex = /@(\w+)/g;
                        updatedContentReply2 = updatedContentReply2.replace(
                          mentionRegex,
                          (match, username) => {
                            const user = mentionableUsers.find((user) => {
                              const [, userName] = user.split(":::");
                              return userName === username;
                            });

                            if (user) {
                              const [displayName, userName, , UUID] = user.split(":::");
                              if (c.mentions) {
                                c.mentions.push(UUID);
                              } else {
                                c.mentions = [UUID];
                              }

                              return `<a href="/u/${userName}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@${displayName}</a>`;
                            }

                            console.warn("⚠️ Mentioned user not found:", username);
                            return `<a href="/404" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">@unknown-user</a>`;
                          }
                        );
                      }

                      const sanitized = updatedContentReply2
                        ? sanitizeComment(updatedContentReply2)
                        : null;

                      const updatedReply = {
                        ...r,
                        id: data.data.id,
                        content: sanitized,
                        attachment: data.data.attachment,
                      };
                      return updatedReply;
                    }
                    return rr;
                  });

                  return { ...r, replies: updatedLevel2Replies };
                }

                return r;
              });

              return { ...c, replies: updatedReplies };
            }
            return c;
          });
          return updatedComments;
        });

        if (TURNSTILE_ENABLED) {
          // ✅ comment posted successfully → burn the token
          console.debug("[TEST COMMENT NOT POSTING] Comment posted successfully, clearing token and re-requesting Turnstile");
          setTurnstileToken(null);
          setTokenTimestamp(null);

          // immediately request a new one so the user can comment again without clicking
          turnstileRef.current?.reset();
          turnstileRef.current?.execute();
        }
      } catch (error) {
        console.error("Error submitting comment:", error);
      }
    };
 
    submitComment();
  };

  // handle unpinning
  const handleUnpin = async () => {
    setPinnedComment(null);
    const accessToken = localStorage.getItem("access_token");
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`;
    }

    await fetch(`${backendUrl}/api/comments/pin_comment`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        comment_section_id: decoded_comment_section_id,
        comment_id: -1,
      }),
    });
  };

  const insertFormat = (
    formatOrMarkdown: string,
    parentId: number | null = null,
    customFileInputRef?: React.RefObject<HTMLInputElement | null>,
    customTextAreaRef?: React.RefObject<HTMLTextAreaElement | null>,
    isCompleteMarkdown: boolean = false // Parameter to indicate if formatOrMarkdown contains a complete markdown string
  ) => {
    // Use the refs passed from the specific component (CommentInput or ReplyForm)
    // These refs are passed through FormattingToolbar
    const currentTextAreaRef = customTextAreaRef;

    if (!currentTextAreaRef?.current) {
      console.warn(
        "Text area ref not found for insertFormat. Ensure it's passed correctly from the calling component."
      );
      return;
    }
    const textArea = currentTextAreaRef.current;
    const start = textArea.selectionStart;
    const end = textArea.selectionEnd;
    const selectedText = textArea.value.substring(start, end);
    let prefix = "";
    let suffix = "";
    let replacement = ""; // Renamed from finalTextToInsert for clarity before switch

    if (isCompleteMarkdown) {
      // If complete markdown is provided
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
          if (selectedText.includes("\n")) {
            // Block code
            prefix = "```\n";
            suffix = "\n```";
          } else {
            // Inline code
            prefix = "`";
            suffix = "`";
          }
          break;
        case "quote": // Assuming 'quote' is for blockquote
          prefix = "> ";
          suffix = "";
          // If selected text spans multiple lines, prefix each line
          if (selectedText.includes("\n")) {
            replacement = selectedText
              .split("\n")
              .map((line) => prefix + line)
              .join("\n");
          } else {
            // For single line, we'll use prefix and selectedText later
          }
          break;
        case "ul":
          prefix = "- ";
          suffix = "";
          if (selectedText.includes("\n")) {
            replacement = selectedText
              .split("\n")
              .map((line) => prefix + line)
              .join("\n");
          }
          break;
        case "ol":
          // For OL, prefixing each line with "1. " might not be ideal if the user selects existing numbers.
          // A more robust solution would parse and re-number, or simply add "1. " to the first line.
          // For simplicity here, we'll apply to each line if multi-line.
          prefix = "1. ";
          suffix = "";
          if (selectedText.includes("\n")) {
            replacement = selectedText
              .split("\n")
              .map((line, index) => `${index + 1}. ${line}`)
              .join("\n");
          }
          break;
        case "spoiler":
          prefix = "||";
          suffix = "||";
          break;
        // Link insertion is handled by the LinkModal component via the "link_modal_trigger" action
        // in FormattingToolbar.tsx, which calls handleInsertLinkFromModal and passes a complete markdown
        // string to this function. We include this case for backwards compatibility
        case "link":
          // If text is selected, create a link with that text
          if (selectedText) {
            prefix = "[";
            suffix = "](url)";
          } else {
            // If no text selected, insert a placeholder link
            replacement = "[link text](url)";
          }
          break;
        // Cases for "image", "gif", "mention" are handled by FormattingToolbar directly
        // or need specific logic here if they manipulate text.
        // For now, assuming they don't fall into this text manipulation.
        default:
          // Check if formatOrMarkdown contains a complete markdown format (e.g. from LinkModal)
          if (isCompleteMarkdown) {
            // For complete markdown from modal (like "[text](url)")
            replacement = formatOrMarkdown;
          } else {
            console.warn(
              "Unknown format type for text manipulation:",
              formatOrMarkdown
            );
            // If it's an action like 'image', 'gif', 'mention', or 'link_modal_trigger'
            // that doesn't manipulate text here, just return.
            // These are handled by the FormattingToolbar directly
            if (
              ["image", "gif", "mention", "link_modal_trigger"].includes(
                formatOrMarkdown
              )
            ) {
              return;
            }
            return; // Or handle as an error
          }
      }
    }

    let finalTextToInsert;
    if (replacement) {
      // If replacement was determined by a special case (blockquote, lists, raw markdown)
      finalTextToInsert = replacement;
    } else {
      // Standard prefix/suffix application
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
      const event = new Event("input", { bubbles: true });
      textArea.dispatchEvent(event); // Helps if it's a controlled component listening to 'onInput' or 'onChange'
    } else {
      // For the main comment input:
      // CommentInput.tsx should be a controlled component.
      // By setting textArea.value and dispatching an 'input' event,
      // CommentInput's onChange handler will be triggered, updating its internal state.
      textArea.value = newText;
      const event = new Event("input", { bubbles: true });
      textArea.dispatchEvent(event);
    }

    textArea.focus();
    // Adjust cursor position
    if (isCompleteMarkdown || replacement) {
      // For complete markdown or when replacement string was used
      textArea.setSelectionRange(
        start + finalTextToInsert.length,
        start + finalTextToInsert.length
      );
    } else if (selectedText) {
      // Text was selected and wrapped
      textArea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + selectedText.length
      );
    } else {
      // No text selected, just inserted prefix/suffix, cursor in middle
      textArea.setSelectionRange(start + prefix.length, start + prefix.length);
    }
  };

  return (
    <ThemeProvider defaultTheme={defaultTheme}>
      <StorageAccessPrompt />

      {TURNSTILE_ENABLED && (
        <Turnstile
          key={pathname}
          ref={turnstileRef}
          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
          onSuccess={(token) => {
            console.debug("[TEST COMMENT NOT POSTING] Turnstile onSuccess called, token length:", token?.length);
            setTurnstileToken(token);
            setTokenTimestamp(Date.now());
          }}
          options={{ size: "invisible" }}
        />
      )}

      <div className="max-w-[90%] mx-auto p-3 sm:p-6 bg-background min-h-screen">
        {userData && !userData.has_verified && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg shadow-md mb-6 overflow-hidden">
            <div className="px-3 sm:px-4 py-3 sm:py-3.5">
              <div className="flex items-start gap-2 sm:gap-3">
                <div className="w-6 h-6 sm:w-8 sm:h-8 bg-amber-100 dark:bg-amber-900/40 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 sm:mt-0">
                  <svg
                    className="w-3 h-3 sm:w-4 sm:h-4 text-amber-600 dark:text-amber-500"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm sm:text-base font-semibold text-text-primary mb-1">
                    Email Verification Required
                  </h3>
                  <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                    You must verify your email to avoid account deletion. Check your inbox for the verification link.
                  </p>
                </div>
              </div>
              <div className="mt-3 sm:mt-4 flex flex-col sm:flex-row gap-2 sm:ml-11">
                <button
                  className="flex-1 sm:flex-initial px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:ring-offset-1 focus:ring-offset-background"
                  onClick={() => {
                    const verifyUrl = `${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/settings?tab=account`;
                    window.open(verifyUrl, "_blank", "noopener,noreferrer");
                  }}
                  type="button"
                >
                  Verify Email
                </button>
              </div>
            </div>
          </div>
        )}
        {hasWebsiteRules && (
          <div className="bg-popover border border-popover-border rounded-lg shadow-md mb-6 flex items-center justify-between p-4">
            <span className="text-sm text-text-secondary">
              By commenting, you agree to abide by this website&apos;s rules.
            </span>
            <button
              className="ml-4 bg-primary text-primary-foreground py-1 px-3 rounded hover:opacity-90 transition-colors text-xs font-medium"
              onClick={() => {
                const websiteId =
                  decoded_comment_section_id.split("$$$<<<>>>...")[0];
                const rulesUrl = `${process.env.NEXT_PUBLIC_LANDING_PAGE_URL}/rules/${websiteId}`;
                window.open(rulesUrl, "_blank", "noopener,noreferrer");
              }}
              type="button"
            >
              View Rules
            </button>
          </div>
        )}
        {shouldShowRestrictedWarning && (
          <div className="relative overflow-hidden rounded-xl mb-6 shadow-sm border border-amber-300/60 bg-gradient-to-r from-amber-100 via-amber-50 to-amber-100 text-amber-900 p-4 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-amber-200/70 rounded-full p-2">
                <AlertTriangle className="w-5 h-5 text-amber-700" />
              </div>
              <span className="text-sm font-medium">
                This website has applied restrictions to prevent abuse that
                currently apply to you.
              </span>
            </div>
            <button
              className="ml-4 bg-amber-600 hover:bg-amber-700 text-white font-semibold py-1.5 px-3.5 rounded-md text-xs transition-all shadow-sm"
              onClick={() => setShowPopupForRestrictions(true)} // popup to be added
              type="button"
            >
              See Restrictions
            </button>
          </div>
        )}
        {showPopupForRestrictions && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm"
            onClick={() => setShowPopupForRestrictions(false)}
          >
            <div
              className="relative bg-background border border-border rounded-2xl shadow-lg max-w-md w-[90%] p-6"
              onClick={(e) => e.stopPropagation()} // prevent close when clicking inside
            >
              {/* Close button */}
              <button
                onClick={() => setShowPopupForRestrictions(false)}
                className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Title */}
              <h2 className="text-lg font-semibold text-text-primary mb-4 flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-500" />
                <span>Restriction Details</span>
              </h2>

              <div className="space-y-3 text-sm">
                {/* Account age restriction */}
                {canPostCommentsBecauseOfAccountAgeRequirement !== true && (
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg p-3">
                    <strong className="text-amber-800 dark:text-amber-400">
                      Commenting restricted:
                    </strong>{" "}
                    Your account is too new to post comments. You’ll be able to
                    post in{" "}
                    <span className="font-medium text-amber-700 dark:text-amber-500">
                      {
                        timeRemainingUntilAbleToPostCommentsBecauseOfAccountAgeRequirement
                      }
                    </span>
                    <span className="text-text-secondary">.</span>
                  </div>
                )}

                {/* Global attachment restriction */}
                {attachmentsDisabledGlobally && (
                  <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 rounded-lg p-3">
                    <strong className="text-rose-800 dark:text-rose-400">
                      Attachments disabled:
                    </strong>{" "}
                    <span className="text-text-secondary">
                      This website currently has attachments disabled for
                      everyone.
                    </span>
                  </div>
                )}

                {/* Member-age-based attachment restriction */}
                {!attachmentsDisabledGlobally && !allowAttachments && (
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg p-3">
                    <strong className="text-amber-800 dark:text-amber-400">
                      Attachment restricted:
                    </strong>{" "}
                    You’ll be able to upload attachments in{" "}
                    <span className="font-medium text-amber-700 dark:text-amber-500">
                      {timeRemainingUntilAbleToPostAttachments}
                    </span>
                    .
                  </div>
                )}

                {/* Upvoting restriction */}
                {!allowUpvoting && (
                  <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 rounded-lg p-3">
                    <strong className="text-amber-800 dark:text-amber-400">
                      Upvoting restricted:
                    </strong>{" "}
                    You’ll be able to upvote comments in{" "}
                    <span className="font-medium text-amber-700 dark:text-amber-500">
                      {timeRemainingUntilAbleToUpvote}
                    </span>
                    .
                  </div>
                )}

                {/* If no restrictions */}
                {canPostCommentsBecauseOfAccountAgeRequirement === true &&
                  allowAttachments &&
                  allowUpvoting &&
                  !attachmentsDisabledGlobally && (
                    <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800/50 rounded-lg p-3 text-green-800 dark:text-green-400">
                      ✅ You currently have no active restrictions.
                    </div>
                  )}
              </div>
            </div>
          </div>
        )}

        <CommentHeader
          commentCount={commentsCounter}
          sortBy={sortBy}
          setSortBy={handleSortChange}
        />

        {userData?.isBanned ? (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-lg shadow-md mb-6">
            <h2 className="text-xl font-bold mb-2">
              🚫 Sorry, you don&apos;t have access to this comment section right
              now.
            </h2>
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
                : new Date(userData?.banInfo?.unban_at || "").toLocaleString(
                    undefined,
                    {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                      timeZoneName: "short",
                    }
                  )}
            </p>
            <p className="text-sm">Reason: {userData?.banInfo?.reason}</p>
          </div>
        ) : isCommentSectionLocked && !userData?.isModerator ? (
          <div className="bg-popover border border-popover-border rounded-lg shadow-md mb-6 overflow-hidden">
            <div className="bg-danger-soft-bg px-4 py-2.5 border-b border-danger-border flex items-center gap-2">
              <RiLockLine
                className="h-5 w-5 text-danger-icon shrink-0"
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-danger-soft-text">
                Comments Locked
              </span>
            </div>
            <div className="p-4">
              <p className="text-sm text-text-secondary">
                This comment section has been temporarily disabled by a
                Moderator. New comments cannot be added at this time.
              </p>
            </div>
          </div>
        ) : canPostCommentsBecauseOfAccountAgeRequirement !== true ? (
          <div className="bg-amber-100 border-l-4 border-amber-500 text-amber-800 p-4 rounded-lg shadow-md mb-6">
            <h2 className="text-lg font-semibold mb-1">
              ⚠️ You can’t comment yet.
            </h2>
            <p className="text-sm">
              You are currently unable to comment because of website
              restrictions that apply to you.
            </p>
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
            selectedImage={selectedImage}
            setSelectedImage={setSelectedImage}
            mentionableUsers={mentionableUsers}
            setMentionableUsers={setMentionableUsers}
            handleFetchGifs={handleFetchGifs}
            allowAttachments={allowAttachments}
            attachmentsDisabledGlobally={attachmentsDisabledGlobally}
          />
        )}

        {/* Conditional Rendering */}
        {isLoading ? (
          <div className="flex flex-col justify-center items-center h-full space-y-4">
            <div className="flex items-center space-x-3">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent"></div>
              <span className="text-text-primary font-medium">
                Yaply is loading...
              </span>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="flex items-center space-x-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-md transition-colors text-sm font-medium"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                ></path>
              </svg>
              <span>Refresh</span>
            </button>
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
                <LockSection
                  sectionId={decoded_comment_section_id}
                  userData={userData}
                  isCommentSectionLocked={isCommentSectionLocked}
                />
              )}

              {haveHighlightedComment && highlightedCommentObj !== null && (
                <div className="bg-popover border border-popover-border rounded-lg shadow-md mb-6 overflow-hidden">
                  <div className="bg-[var(--color-share-bg-soft)] px-4 py-2.5 border-b border-[var(--color-share-border)] flex items-center gap-2">
                    <RiShareLine
                      className="h-5 w-5 text-[var(--color-share-icon)]"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-[var(--color-share-text-primary)]">
                      Shared with You
                    </span>
                  </div>
                  <div className="p-4">
                    <CommentPreview
                      comment={highlightedCommentObj}
                      mods={mods}
                      mentionableUsers={mentionableUsers}
                      userData={userData}
                      setComments={setComments}
                      comments={comments}
                      setPinnedComment={setPinnedComment}
                      isCommentSectionLocked={isCommentSectionLocked}
                      isPin={false}
                    />
                  </div>
                </div>
              )}
              {pinnedComment && pinnedComment !== null && (
                <div className="bg-popover border border-popover-border rounded-lg shadow-md mb-6 overflow-hidden">
                  <div className="bg-[var(--color-info-bg-soft)] px-4 py-2.5 border-b border-[var(--color-info-border)] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RiPushpinLine
                        className="h-5 w-5 text-[var(--color-info-icon)]"
                        aria-hidden="true"
                      />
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
                    <CommentPreview
                      comment={pinnedComment}
                      mods={mods}
                      mentionableUsers={mentionableUsers}
                      userData={userData}
                      setComments={setComments}
                      comments={comments}
                      setPinnedComment={setPinnedComment}
                      isCommentSectionLocked={isCommentSectionLocked}
                      isPin={true}
                    />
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
                gifResults={gifResults}
                handleFetchGifs={handleFetchGifs}
                canPostCommentsBecauseOfAccountAgeRequirement={
                  canPostCommentsBecauseOfAccountAgeRequirement
                }
                allowAttachments={allowAttachments}
                allowUpvoting={allowUpvoting}
                attachmentsDisabledGlobally={attachmentsDisabledGlobally}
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
    </ThemeProvider>
  );
}

export default function CommentsEmbed() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CommentsEmbedContent />
    </Suspense>
  );
}
