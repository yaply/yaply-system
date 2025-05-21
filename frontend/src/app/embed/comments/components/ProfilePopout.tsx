import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion'; // Import AnimatePresence
import { UserData } from '../types';

interface ProfilePopoutProps {
  userData: UserData | null | undefined;
  avatarRect: DOMRect | null;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  isVisible: boolean; // Add isVisible prop
}

export const ProfilePopout: React.FC<ProfilePopoutProps> = ({
  userData,
  avatarRect,
  onMouseEnter,
  onMouseLeave,
  isVisible, // Use isVisible prop
}) => {
  // Still return null if essential data is missing initially
  if (!userData || !avatarRect) {
    return null;
  }

  const username = userData.userName || userData.userDisplayName?.replace(/\s+/g, '').toLowerCase() || 'anonymous';
  const bio = (userData as any).userBio || 'No bio available.';

  const popoutStyle: React.CSSProperties = {
    position: 'absolute',
    top: `${avatarRect.top + window.scrollY - 12}px`,
    left: `${avatarRect.left + window.scrollX + avatarRect.width + 10}px`,
    transform: 'translate(-50%, -100%)',
    zIndex: 50,
    maxWidth: 'calc(100vw - 2rem)',
  };

  // Always render the portal, let AnimatePresence handle the content
  return createPortal(
    <AnimatePresence> {/* Wrap content with AnimatePresence */}
      {isVisible && ( // Conditionally render the motion.div based on isVisible
        <motion.div
          key="profile-popout" // Add a key for AnimatePresence
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }} // This exit animation should now work
          transition={{ duration: 0.1, ease: 'easeOut' }}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          className="w-60 sm:w-64 bg-popover rounded-xl shadow-popover border border-popover-border p-4"
          style={popoutStyle}
        >
          {/* Avatar and Name */}
          <div className="flex items-center mb-3">
            <div className="w-12 h-12 rounded-full bg-popover-hover flex items-center justify-center flex-shrink-0 mr-3 overflow-hidden">
              {userData.userPfp ? (
                <img src={userData.userPfp} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-primary font-semibold text-lg">??</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-popover-foreground text-base truncate">
                {userData.userDisplayName || 'Anonymous'}
              </p>
              <p className="text-popover-foreground/70 text-sm truncate">
                @{username}
              </p>
            </div>
          </div>
          {/* Bio */}
          <p className="text-popover-foreground/80 text-sm leading-snug">
            {bio}
          </p>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};