import { embedSession } from "../hooks/sessionStorage";
import React from "react";
import { UserData } from "../types";
import { Bounce, toast } from 'react-toastify';
import { RiLockLine, RiLockUnlockLine, RiShieldCheckLine, RiErrorWarningLine } from "react-icons/ri";

interface LockSectionProps {
    sectionId: string;
    userData: UserData | null;
    isCommentSectionLocked: boolean;
}

const LockSection: React.FC<LockSectionProps> = ({
    sectionId,
    userData,
    isCommentSectionLocked,
}) => {
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

    const handleLock = () => {
        const payload = {
            comment_section_id: sectionId,
            user_id: userData?.userId || null,
        };
        const fetchUrl = `${backendUrl}/api/comment_section/lock`;

        const accessToken = embedSession.getItem('access_token');
        const headers: Record<string, string> = {
            "Content-Type": "application/json"
        };
        
        if (accessToken) {
            headers["Authorization"] = `Bearer ${accessToken}`;
        }

        fetch(fetchUrl, {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
        })
        .then(async (response) => {
            const responseData = await response.json();
            const toastTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
            if (response.ok) {
                toast.success(responseData.message || `Section action processed.`, {
                    position: "bottom-right", autoClose: 5000, hideProgressBar: false, closeOnClick: false,
                    pauseOnHover: true, draggable: true, progress: undefined, theme: toastTheme, transition: Bounce,
                });
            } else {
                toast.error(responseData.message || "An error occurred.", {
                    position: "bottom-right", autoClose: 5000, hideProgressBar: false, closeOnClick: false,
                    pauseOnHover: true, draggable: true, progress: undefined, theme: toastTheme, transition: Bounce,
                });
            }
        })
        .catch((error) => {
            const toastTheme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
            toast.error(`Failed to process section action. Please try again.`, { // Adjusted message
                position: "bottom-right", autoClose: 5000, hideProgressBar: false, closeOnClick: false,
                pauseOnHover: true, draggable: true, progress: undefined, theme: toastTheme, transition: Bounce,
            });
            console.error(`Error processing section action:`, error);
        });
    };

    if (!userData || !userData.isModerator) {
        return null;
    }

    // UI Text and Icons based on isCommentSectionLocked prop
    const buttonActionText = isCommentSectionLocked ? "Unlock Section" : "Lock Section";
    const ActionIconComponent = isCommentSectionLocked ? RiLockUnlockLine : RiLockLine;
    
    const buttonBaseClasses = "px-4 py-2 text-sm font-medium rounded-md flex items-center justify-center gap-2 transition-all duration-150 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-background";
    
    const buttonColorClasses = isCommentSectionLocked 
        ? "bg-green-600 hover:bg-green-700 text-white focus:ring-green-500"
        : "bg-red-600 hover:bg-red-700 text-white focus:ring-red-500";

    const statusIcon = isCommentSectionLocked 
        ? <RiErrorWarningLine className="w-5 h-5 text-red-500 shrink-0" /> 
        : <RiShieldCheckLine className="w-5 h-5 text-green-500 shrink-0" />;

    const statusText = isCommentSectionLocked
        ? "This comment section is currently locked."
        : "This comment section is currently open.";  
    
    const actionDescription = isCommentSectionLocked
        ? "Clicking the button will unlock the comment section. The section is currently locked."
        : "Clicking the button will lock the comment section. The section is currently open.";

    return (
        <div className={`mt-6 mb-4 p-4 rounded-lg shadow-sm border ${isCommentSectionLocked ? 'bg-red-500/10 border-red-500/30' : 'bg-green-500/10 border-green-500/30'}`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"> 
                <div className="flex items-start gap-3 flex-1">
                    {statusIcon}
                    <div>
                        <p className={`text-sm font-semibold ${isCommentSectionLocked ? 'text-red-700 dark:text-red-300' : 'text-green-700 dark:text-green-300'}`}>
                            {statusText}
                        </p>
                        <p className="text-xs text-text-secondary mt-1">
                            {actionDescription}
                        </p>
                    </div>
                </div>
                
                <button
                    onClick={handleLock}
                    className={`${buttonBaseClasses} ${buttonColorClasses} sm:ml-4 shrink-0`}
                    aria-label={buttonActionText}
                >
                    <ActionIconComponent size={18} aria-hidden="true" />
                    <span>{buttonActionText}</span>
                </button>
            </div>
        </div>
    );
}

export default LockSection;