import React from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';
import { UserData } from '../types';

interface ProfilePopoutProps {
  userData: UserData | null | undefined;
  avatarRect: DOMRect | null;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  isVisible: boolean;
}

export const ProfilePopout: React.FC<ProfilePopoutProps> = ({
  userData,
  avatarRect,
  onMouseEnter,
  onMouseLeave,
  isVisible,
}) => {
  if (!userData || !avatarRect) {
    return null;
  }

  const username = userData.userName || userData.userDisplayName?.replace(/\s+/g, '').toLowerCase() || 'anonymous';
  const bio = userData.userBio || 'No bio available.';
  const landing_page_url = process.env.NEXT_PUBLIC_LANDING_PAGE_URL;

  console.log("userData for ProfilePopout:", JSON.parse(JSON.stringify(userData)));


  // Add click handler for profile redirect
  const handleProfileClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (userData.userName) {
      window.open(`${landing_page_url}/user/${userData.userName}`, '_blank', 'noopener,noreferrer');
    }
  };

  // Handle mouse events to keep popout open
  const handleMouseEnterPopout = (e: React.MouseEvent) => {
    e.stopPropagation();
    onMouseEnter();
  };

  const handleMouseLeavePopout = (e: React.MouseEvent) => {
    e.stopPropagation();
    onMouseLeave();
  };

  const popoutStyle: React.CSSProperties = {
    position: 'absolute',
    top: `${avatarRect.top + window.scrollY - 12}px`,
    left: `${avatarRect.left + window.scrollX + avatarRect.width + 10}px`,
    transform: 'translate(-50%, -100%)',
    zIndex: 50,
    maxWidth: 'calc(100vw - 2rem)',
  };

  const getDisplayNameStyle = (): React.CSSProperties => {
    const style: React.CSSProperties = {};
    console.log("This is userData for ProfilePopout", userData);
    if (userData.has_colored_name_effect === false) return style
    if (userData.enable_name_effect === false) return style

    // Only apply name color if user has set one
    if (userData.name_color) {
      style.color = userData.name_color;
    }

    // If glow is enabled, apply glow effects
    if (userData.glow_enabled && userData.glow_color) {
      const glowIntensity = "0 0 10px";
      style.textShadow = `${glowIntensity} ${userData.glow_color}, ${glowIntensity} ${userData.glow_color}`;

      // Apply optional animation (only if valid)
      if (userData.glow_animation && userData.glow_animation !== "none") {
        if (userData.glow_animation === 'pulse') style.animation = `${userData.glow_animation}-glow 2s ease-in-out infinite`;
      }
    }
    console.log("This is style for ProfilePopout", style);
    return style;
  };

  return createPortal(
    <AnimatePresence>
      <style jsx>{`
        @keyframes pulse-glow {
          0%,
          100% {
            text-shadow: 0 0 5px ${userData.glow_color}, 0 0 10px ${userData.glow_color}, 0 0 15px ${userData.glow_color};
          }
          50% {
            text-shadow: 0 0 10px ${userData.glow_color}, 0 0 20px ${userData.glow_color}, 0 0 30px ${userData.glow_color};
          }
        }
      `}</style>
    
      {isVisible && (
        <motion.div
          key="profile-popout"
          initial={{ opacity: 0, y: -8, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.1, ease: 'easeOut' }}
          onMouseEnter={handleMouseEnterPopout}
          onMouseLeave={handleMouseLeavePopout}
          className="w-60 sm:w-64 bg-popover rounded-xl shadow-popover border border-popover-border p-4 transition-colors duration-200"
          style={popoutStyle}
        >
          {/* Avatar and Name - CLICKABLE SECTION */}
          <div className="flex items-center mb-3">
            <div 
              onClick={handleProfileClick}
              onMouseDown={(e) => e.stopPropagation()}
              className="w-12 h-12 rounded-full bg-popover-hover flex items-center justify-center flex-shrink-0 mr-3 overflow-hidden cursor-pointer hover:ring-2 hover:ring-primary/30 transition-all"
            >
              {userData.userPfp ? (
                <Image 
                  src={userData.userPfp} 
                  alt="User profile picture" 
                  width={48}
                  height={48}
                  className="w-full h-full object-cover" 
                />
              ) : (
                <span className="text-primary font-semibold text-lg">??</span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span
                onClick={handleProfileClick}
                onMouseDown={(e) => e.stopPropagation()}
                className="font-semibold text-popover-foreground text-base truncate hover:text-primary transition-colors cursor-pointer"
                style={getDisplayNameStyle()}
              >
                {userData.userDisplayName || "Anonymous"}
              </span>
              <p className="text-popover-foreground/70 text-sm truncate">
                @{username}
              </p>
            </div>
          </div>
          
          {/* Bio - NOT CLICKABLE */}
          <p className="text-popover-foreground/80 text-sm leading-snug mb-2">
            {bio}
          </p>
          
          {/* Click hint - NOT CLICKABLE */}
          <div className="text-popover-foreground/50 text-xs italic flex items-center gap-1">
            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M12.293 5.293a1 1 0 011.414 0l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-2.293-2.293a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
            Click avatar or name to view profile
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};