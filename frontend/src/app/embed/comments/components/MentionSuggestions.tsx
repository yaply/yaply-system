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
            className="absolute z-50 bg-white rounded-md shadow-lg border border-gray-200 max-h-48 overflow-y-auto"
            style={{ top: position.top, left: position.left }}
        >
            {suggestions.map((username, index) => (
                <div
                    key={username}
                    className={`px-4 py-2 cursor-pointer hover:bg-gray-100 ${
                        index === activeSuggestion ? 'bg-gray-100' : ''
                    }`}
                    onClick={() => onSelect(username)}
                >
                    {username}
                </div>
            ))}
        </div>
    );
};