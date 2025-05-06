import React, { useState, useRef, useEffect } from "react";
import { UserData } from "../types";
import { Bounce, toast } from 'react-toastify';

interface EditProps {
    sectionId: string;
    userData: UserData | null;
    isCommentSectionLocked: boolean;
}

const LockSection: React.FC<EditProps> = ({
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

        fetch(`${backendUrl}/api/comment_section/lock`, {
            method: "POST",
            headers: {
            "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify(payload),
        })
            .then(async (response) => {
                const responseData = await response.json();
                if (response.ok) {
                    toast.success(responseData.message, {
                        position: "bottom-right",
                        autoClose: 5000,
                        hideProgressBar: false,
                        closeOnClick: false,
                        pauseOnHover: true,
                        draggable: true,
                        progress: undefined,
                        theme: "light",
                        transition: Bounce,
                    });
                } else {
                    toast.error(responseData.message || "An error occurred.", {
                        position: "bottom-right",
                        autoClose: 5000,
                        hideProgressBar: false,
                        closeOnClick: false,
                        pauseOnHover: true,
                        draggable: true,
                        progress: undefined,
                        theme: "light",
                        transition: Bounce,
                    });
                }
                })
                .catch((error) => {
                    toast.error("Failed to lock the section. Please try again.", {
                        position: "bottom-right",
                        autoClose: 5000,
                        hideProgressBar: false,
                        closeOnClick: false,
                        pauseOnHover: true,
                        draggable: true,
                        progress: undefined,
                        theme: "light",
                        transition: Bounce,
                    });

                    console.error("Error locking section:", error);
        });
    }


    return (
        <div className="mt-4 w-full" style={{ maxWidth: '100%', boxSizing: 'border-box' }}>
            <div 
            style={{
                padding: '10px',
                border: '1px solid #ccc',
                borderRadius: '5px',
                backgroundColor: '#f9f9f9',
                marginBottom: '10px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
            }}
            >
            <p style={{ margin: 0, fontSize: '14px', color: '#333' }}>
                {isCommentSectionLocked ? 
                ("Unlock this comment section to allow users to interact again.") 
                : 
                ("You may lock this comment section to prevent new comments from users that are not Moderators.")}
            </p>
            <button
                onClick={handleLock}
                style={{
                    padding: '5px 15px',
                    backgroundColor: '#007bff',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '5px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    marginBottom: '5px',
                }}
            >
                {isCommentSectionLocked ? 
                ("🔓 Unlock") 
                : 
                ("🔒 Lock")}
            </button>
            </div>
        </div>
    );
}

export default LockSection;
