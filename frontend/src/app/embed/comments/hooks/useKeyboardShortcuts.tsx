import { useEffect, useState } from 'react';

// Create a global state outside the hook to track if keyboard nav is enabled
let isKeyboardModeEnabled = false;
const keyboardModeListeners: Set<() => void> = new Set();

// Function to notify all listeners when mode changes
const notifyKeyboardModeListeners = () => {
  keyboardModeListeners.forEach(listener => listener());
};

// Global toggle handler - used once for the whole app
const setupGlobalKeyboardModeToggle = (() => {
  let isSetup = false;
  
  return () => {
    if (isSetup) return;
    
    window.addEventListener('keydown', (e) => {
      // Check for Shift+K combo
      if (e.key === 'K' && e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
        // Only prevent default if not in an input field
        if (!(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement ||
          (e.target as HTMLElement).isContentEditable
        )) {
          e.preventDefault();
        }
        
        // Toggle the global keyboard mode
        isKeyboardModeEnabled = !isKeyboardModeEnabled;
        
        // Show notification
        const notification = document.createElement('div');
        notification.style.position = 'fixed';
        notification.style.top = '20px';
        notification.style.right = '20px';
        notification.style.backgroundColor = isKeyboardModeEnabled ? '#4299e1' : '#a0aec0';
        notification.style.color = 'white';
        notification.style.padding = '8px 16px';
        notification.style.borderRadius = '4px';
        notification.style.zIndex = '9999';
        notification.style.transition = 'opacity 0.3s';
        notification.style.boxShadow = '0 2px 5px rgba(0,0,0,0.2)';
        notification.textContent = `Keyboard navigation: ${isKeyboardModeEnabled ? 'ON' : 'OFF'}`;
        
        document.body.appendChild(notification);
        
        // Remove after 2 seconds
        setTimeout(() => {
          notification.style.opacity = '0';
          setTimeout(() => notification.remove(), 300);
        }, 2000);
        
        // Notify all components
        notifyKeyboardModeListeners();
      }
    });
    
    isSetup = true;
  };
})();

interface KeyboardShortcutProps {
  onNextComment?: () => void;
  onPrevComment?: () => void;
  onNextReply?: () => void;
  onPrevReply?: () => void;
  onReply?: () => void;
  onCollapse?: () => void;
  onEdit?: () => void;
  onCancel?: () => void;
  isEditing?: boolean;
  isReplying?: boolean;
  isAuthor?: boolean;
  hasReplies?: boolean;
  isActive?: boolean;
  isFocusedThread?: boolean;
}

export const useKeyboardShortcuts = ({
  onNextComment,
  onPrevComment,
  onNextReply,
  onPrevReply,
  onReply,
  onCollapse,
  onEdit,
  onCancel,
  isEditing = false,
  isReplying = false,
  isAuthor = false,
  hasReplies = false,
  isActive = false,
  isFocusedThread = false,
}: KeyboardShortcutProps) => {
  // Local state that syncs with the global keyboard mode
  const [localKeyboardEnabled, setLocalKeyboardEnabled] = useState(isKeyboardModeEnabled);
  
  // Setup the global toggle just once
  useEffect(() => {
    setupGlobalKeyboardModeToggle();
    
    // This function will be called LATER when Shift+K is pressed
    const updateLocalState = () => {
      // *** PUT THE LOG HERE ***
      console.log('Listener notified! Updating local state. New global state:', isKeyboardModeEnabled); 
      setLocalKeyboardEnabled(isKeyboardModeEnabled);
    };
    
    // Set the INITIAL state based on the global state at mount time
    // (This part is okay here, but the log was misleading)
    setLocalKeyboardEnabled(isKeyboardModeEnabled); 
    
    // Add the function to the set of listeners
    keyboardModeListeners.add(updateLocalState);
    
    // Clean up listener when component unmounts
    return () => {
      console.log('Cleaning up listener for a component instance'); // Optional: good for seeing unmounts
      keyboardModeListeners.delete(updateLocalState);
    };
  }, []); // Runs only once on mount
  
  // The main keyboard shortcut handler
  useEffect(() => {
    // *** ADD LOGGING HERE ***
    console.log(
      `Hook effect check. Component Active: ${isActive}, FocusedThread: ${isFocusedThread}, Keyboard Mode Enabled: ${localKeyboardEnabled}`
    );

    // Only attach listeners if both keyboard mode is enabled AND this comment is active
    if (!localKeyboardEnabled || (!isActive && !isFocusedThread)) { 
      console.log("--> Listener NOT attached (Inactive or Mode OFF)");
      return; 
    }

    console.log("--> Attaching keydown listener..."); // <-- Look for this log!

    const handleKeyDown = (event: KeyboardEvent) => {
      // Skip if user is typing in an input, textarea, etc.
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement ||
        (event.target as HTMLElement).isContentEditable
      ) {
        return;
      }
      
      // Avoid handling when certain modifier keys are pressed
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      switch (event.key) {
        // Navigation between comments
        case 'j':
          if (onNextComment) {
            event.preventDefault();
            onNextComment();
          }
          break;
        case 'k':
          if (onPrevComment) {
            event.preventDefault();
            onPrevComment();
          }
          break;

        // Navigation between replies in current comment
        case 'n':
          if (onNextReply && hasReplies) {
            event.preventDefault();
            onNextReply();
          }
          break;
        case 'p': 
          if (onPrevReply && hasReplies) {
            event.preventDefault();
            onPrevReply();
          }
          break;

        // Reply to current comment/reply
        case 'r':
          if (onReply && !isEditing && !isReplying) {
            event.preventDefault();
            onReply();
          }
          break;

        // Collapse/expand current comment/reply
        case 'c':
        case '-':
          if (onCollapse) {
            event.preventDefault();
            onCollapse();
          }
          break;

        // Edit comment (only if author)
        case 'e':
          if (onEdit && isAuthor && !isEditing && !isReplying) {
            event.preventDefault();
            onEdit();
          }
          break;

        // Cancel/back operations
        case 'Escape':
          if (onCancel && (isEditing || isReplying)) {
            event.preventDefault();
            onCancel();
          }
          break;
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    
    return () => {
      console.log("--> Removing keydown listener..."); // <-- Look for this too
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    localKeyboardEnabled,
    isActive,
    isFocusedThread,
    onNextComment,
    onPrevComment,
    onNextReply,
    onPrevReply,
    onReply,
    onCollapse,
    onEdit,
    onCancel,
    isEditing,
    isReplying,
    isAuthor,
    hasReplies,
  ]);
  
  // Return the current keyboard state for UI indicators if needed
  return {
    keyboardNavigationEnabled: localKeyboardEnabled
  };
};