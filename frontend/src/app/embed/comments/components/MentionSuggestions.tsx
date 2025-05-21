import React from 'react';

interface MentionSuggestionsProps {
    suggestions: string[]; 
    activeSuggestion: number;
    onSelect: (username: string) => void;
    position: { top: number; left: number };
}

export const MentionSuggestions: React.FC<MentionSuggestionsProps> = ({
    suggestions,
    activeSuggestion,
    onSelect,
    position
}) => {
    if (!suggestions.length) return null;

    return (
        <div
            className="absolute z-50 bg-popover rounded-md shadow-popover border border-popover-border max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-scrollbar-thumb hover:scrollbar-thumb-scrollbar-thumb-hover scrollbar-track-scrollbar-track"
            style={{ top: position.top, left: position.left }}
            role="listbox"
        >
            {suggestions.map((username, index) => (
                <div
                    key={username}
                    className={`px-3 py-2 cursor-pointer text-sm text-popover-foreground transition-colors duration-100 ease-in-out
                        ${ index === activeSuggestion ? 'bg-popover-hover' : 'hover:bg-popover-hover' }
                    `}
                    onClick={() => onSelect(username)}
                    onMouseEnter={(e) => {
                    }}
                    role="option" // Added ARIA role
                    aria-selected={index === activeSuggestion} // Added ARIA attribute
                >
                    {username}
                </div>
            ))}
        </div>
    );
};