import { motion } from 'framer-motion';
import { 
    RiBold, RiItalic, RiUnderline, RiStrikethrough,
    RiLinkM, RiCodeLine, RiDoubleQuotesL, RiImage2Line,
    RiFileGifLine, RiUserLine, RiEyeCloseLine
} from 'react-icons/ri';

interface FormattingToolbarProps {
    isVisible: boolean;
    insertFormat: (format: string, isReply?: boolean) => void;
    isReply?: boolean;
}

export const FormattingToolbar = ({ isVisible, insertFormat, isReply = false }: FormattingToolbarProps) => {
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
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Bold"
                        onClick={() => insertFormat('bold', isReply)}
                    >
                        <RiBold size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Italic"
                        onClick={() => insertFormat('italic', isReply)}
                    >
                        <RiItalic size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Underline"
                        onClick={() => insertFormat('underline', isReply)}
                    >
                        <RiUnderline size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Strikethrough"
                        onClick={() => insertFormat('strikethrough', isReply)}
                    >
                        <RiStrikethrough size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Add Link"
                    >
                        <RiLinkM size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Add Code"
                        onClick={() => insertFormat('code', isReply)}
                    >
                        <RiCodeLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Quote"
                        onClick={() => insertFormat('quote', isReply)}
                    >
                        <RiDoubleQuotesL size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <div className="w-px h-4 sm:h-5 bg-gray-200 mx-1 flex-shrink-0" />
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Upload Image"
                    >
                        <RiImage2Line size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Add GIF"
                    >
                        <RiFileGifLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Mention User"
                    >
                        <RiUserLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
                        title="Spoiler"
                        onClick={() => insertFormat('spoiler', isReply)}
                    >
                        <RiEyeCloseLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />
                    </button>
                </div>
            </div>
        </motion.div>
    );
};