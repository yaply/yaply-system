import Link from 'next/link';
import { useState } from 'react';
import { KeyboardShortcutsPopup } from './KeyboardShortcutsPopup';

export const CommentFooter = () => {
    const [showKeyboardHelp, setShowKeyboardHelp] = useState(false);
    return (
        <div className="mt-8 pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between text-sm text-gray-500">
                <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-700">yaply</span>
                    <button 
                        className="p-1.5 hover:bg-gray-100 rounded-md transition-colors"
                        onClick={() => setShowKeyboardHelp(true)}
                        aria-label="Keyboard shortcuts"
                        title="Keyboard shortcuts"
                    >
                        <svg 
                            xmlns="http://www.w3.org/2000/svg"
                            width="16" 
                            height="16" 
                            viewBox="0 0 24 24" 
                            fill="none" 
                            stroke="currentColor" 
                            strokeWidth="2" 
                            strokeLinecap="round" 
                            strokeLinejoin="round"
                        >
                            <rect x="2" y="4" width="20" height="16" rx="2" ry="2"></rect>
                            <path d="M6 8h4"></path>
                            <path d="M14 8h4"></path>
                            <path d="M6 12h4"></path>
                            <path d="M14 12h4"></path>
                            <path d="M6 16h12"></path>
                        </svg>
                    </button>
                </div>
                <div className="flex items-center gap-4">
                    <Link 
                        href="/" 
                        className="hover:text-gray-700 transition-colors"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Home
                    </Link>
                    <Link 
                        href="/terms" 
                        className="hover:text-gray-700 transition-colors"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Terms
                    </Link>
                </div>
            </div>

            <KeyboardShortcutsPopup 
                isOpen={showKeyboardHelp} 
                onClose={() => setShowKeyboardHelp(false)} 
            />
        </div>
    );
};