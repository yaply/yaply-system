import { motion } from 'framer-motion';
import {
    RiBold, RiItalic, RiUnderline, RiStrikethrough,
    RiLinkM, RiCodeLine, RiDoubleQuotesL, RiImage2Line,
    RiFileGifLine, RiUserLine, RiEyeCloseLine
} from 'react-icons/ri';
import { LinkModal } from './LinkModal'; // Ensure this is imported
import React, { useState, useEffect } from 'react'; // Ensure useState and useEffect are imported
import ReactDOM from 'react-dom'; // Import ReactDOM for portals

interface FormattingToolbarProps {
    isVisible: boolean;
    insertFormat: (
        formatOrMarkdown: string,
        parentId?: number | null,
        fileInputRef?: React.RefObject<HTMLInputElement | null>,
        textAreaRef?: React.RefObject<HTMLTextAreaElement | null>,
        isRawMarkdown?: boolean
    ) => void;
    parentId?: number | null;
    fileInputRef?: React.RefObject<HTMLInputElement | null>;
    textAreaRef?: React.RefObject<HTMLTextAreaElement | null>;
    imageInputId?: string;
}

interface FormatButtonProps {
    icon: React.ReactNode;
    title: string;
    onClick?: () => void;
    isImageButton?: boolean;
}

const FormatButton = ({ icon, title, onClick, isImageButton, imageInputId }: FormatButtonProps & { isImageButton?: boolean; imageInputId?: string }) => (
    isImageButton ? (
        <label
            htmlFor={imageInputId}
            className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0 cursor-pointer"
            title={title}
        >
            {icon}
        </label>
    ) : (
        <button
            type="button"
            className="p-1.5 sm:p-2 text-gray-500 hover:text-blue-500 hover:bg-gray-100 rounded flex-shrink-0"
            title={title}
            onClick={onClick}
        >
            {icon}
        </button>
    )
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
    imageInputId = "image-upload-input",
}: FormattingToolbarProps) => {
    const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
    const [isClient, setIsClient] = useState(false);

    useEffect(() => {
        // Ensure this runs only on the client for portal compatibility
        setIsClient(true);
    }, []);

    // This function handles link insertion from the modal
    // It creates a complete markdown link and passes it to insertFormat
    // with isCompleteMarkdown=true to indicate it should be inserted as-is
    const handleInsertLinkFromModal = (url: string, text: string) => {
        const markdown = `[${text}](${url})`;
        insertFormat(markdown, parentId, fileInputRef, textAreaRef, true); // true = isCompleteMarkdown
        setIsLinkModalOpen(false);
    };

    const formatButtons = [
        { icon: <RiBold size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Bold", formatAction: "bold" },
        { icon: <RiItalic size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Italic", formatAction: "italic" },
        { icon: <RiUnderline size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Underline", formatAction: "underline" },
        { icon: <RiStrikethrough size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Strikethrough", formatAction: "strikethrough" },
        null,
        { icon: <RiLinkM size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Add Link", formatAction: "link_modal_trigger" },
        { icon: <RiCodeLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Add Code", formatAction: "code" },
        { icon: <RiDoubleQuotesL size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Quote", formatAction: "quote" },
        null,
        { icon: <RiImage2Line size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Upload Image", formatAction: "image" },
        { icon: <RiFileGifLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Add GIF", formatAction: "gif" },
        { icon: <RiUserLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Mention User", formatAction: "mention" },
        { icon: <RiEyeCloseLine size={18} className="sm:w-5 sm:h-5 w-4 h-4" />, title: "Spoiler", formatAction: "spoiler" }
    ];

    const modalComponent = isClient && isLinkModalOpen ? ReactDOM.createPortal(
        <LinkModal
            isOpen={isLinkModalOpen} // Pass isOpen to control internal animation if LinkModal uses AnimatePresence
            onClose={() => setIsLinkModalOpen(false)}
            onSubmit={handleInsertLinkFromModal}
            textAreaRef={textAreaRef}
        />,
        document.body // Render modal in document.body
    ) : null;

    return (
        <>
            <motion.div
                initial={false}
                animate={{
                    height: isVisible ? 'auto' : 0,
                    opacity: isVisible ? 1 : 0,
                    marginTop: isVisible ? '0.5rem' : '0',
                    borderTopWidth: isVisible ? '1px' : '0px',
                    borderColor: isVisible ? 'rgb(229 231 235)' : 'transparent',
                }}
                className="overflow-hidden"
            >
                <div className="-mx-2 px-2">
                    <div className="flex flex-wrap items-center gap-1 pt-2">
                        {formatButtons.map((buttonInfo, index) => {
                            if (buttonInfo === null) {
                                return <Divider key={`divider-${index}`} />;
                            }
                            return (
                                <FormatButton
                                    key={buttonInfo.title}
                                    icon={buttonInfo.icon}
                                    title={buttonInfo.title}
                                    onClick={() => {
                                        if (buttonInfo.formatAction === "link_modal_trigger") {
                                            setIsLinkModalOpen(true);
                                        } else if (buttonInfo.formatAction !== "image") {
                                            insertFormat(buttonInfo.formatAction, parentId, fileInputRef, textAreaRef, false);
                                        }
                                    }}
                                    isImageButton={buttonInfo.formatAction === "image"}
                                    imageInputId={imageInputId}
                                />
                            );
                        })}
                    </div>
                </div>
            </motion.div>

            {modalComponent}
        </>
    );
};