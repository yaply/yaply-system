import { motion } from 'framer-motion';
import { 
    RiBold, RiItalic, RiUnderline, RiStrikethrough,
    RiLinkM, RiCodeLine, RiDoubleQuotesL, RiImage2Line,
    RiFileGifLine, RiUserLine, RiEyeCloseLine
} from 'react-icons/ri';

interface FormattingToolbarProps {
    isVisible: boolean;
    insertFormat: (format: string, parentId?: number | null, fileInputRef?: React.RefObject<HTMLInputElement | null>, textAreaRef?: React.RefObject<HTMLTextAreaElement | null>) => void;
    parentId?: number | null;
    fileInputRef?: React.RefObject<HTMLInputElement | null>;
    textAreaRef?: React.RefObject<HTMLTextAreaElement | null>;
}

interface FormatButtonProps {
    icon: React.ReactNode;
    title: string;
    format: string;
    onClick: () => void;
}

const FormatButton = ({ icon, title, onClick }: FormatButtonProps) => (
    <button
        type="button"
        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
        title={title}
        onClick={onClick}
    >
        {icon}
    </button>
);

const Divider = () => (
    <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
);

export const FormattingToolbar = ({ 
    isVisible, 
    insertFormat, 
    parentId = null,
    fileInputRef,
    textAreaRef,
}: FormattingToolbarProps) => {
    const formatButtons = [
        {
            icon: <RiBold size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Bold",
            format: "bold"
        },
        {
            icon: <RiItalic size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Italic",
            format: "italic"
        },
        {
            icon: <RiUnderline size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Underline",
            format: "underline"
        },
        {
            icon: <RiStrikethrough size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Strikethrough",
            format: "strikethrough"
        },
        null, // Divider
        {
            icon: <RiLinkM size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Add Link",
            format: "link"
        },
        {
            icon: <RiCodeLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Add Code",
            format: "code"
        },
        {
            icon: <RiDoubleQuotesL size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Quote",
            format: "quote"
        },
        null, // Divider
        {
            icon: <RiImage2Line size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Upload Image",
            format: "image"
        },
        {
            icon: <RiFileGifLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Add GIF",
            format: "gif"
        },
        {
            icon: <RiUserLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Mention User",
            format: "mention"
        },
        {
            icon: <RiEyeCloseLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />,
            title: "Spoiler",
            format: "spoiler"
        }
    ];

    return (
        <motion.div 
            initial={false}
            animate={{ 
                height: isVisible ? 'auto' : 0,
                opacity: isVisible ? 1 : 0
            }}
            className="overflow-hidden border-t border-gray-200 mt-2"
        >
            <div className="overflow-x-auto -mx-2 px-2">
                <div className="flex items-center gap-1 pt-2 w-max">
                    {formatButtons.map((button, index) => 
                        button === null ? (
                            <Divider key={`divider-${index}`} />
                        ) : (
                            <FormatButton
                                key={button.format}
                                icon={button.icon}
                                title={button.title}
                                format={button.format}
                                onClick={() => insertFormat(button.format, parentId, fileInputRef, textAreaRef)}
                            />
                        )
                    )}
                </div>
            </div>
        </motion.div>
    );
};