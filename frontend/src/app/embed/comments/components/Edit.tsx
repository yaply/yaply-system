import React, { useState, useRef, useEffect } from "react";
import { RiDeleteBinLine, RiEyeLine, RiEyeOffLine } from "react-icons/ri";
import { UserData, Comment } from "../types";
import GifPicker from "./GifPicker"; // Assuming same picker
import { FormattingToolbar } from "./FormattingToolbar";

interface EditProps {
    sectionId: string;
    commentObj: Comment | null;
    userData: UserData | null;
    onCancelEdit: () => void;
    onSubmitEdit: (data: {
        text: string;
        image: File | null;
        gif: string | null;
        spoiler: boolean;
    }) => void;
}

const Edit: React.FC<EditProps> = ({
    sectionId,
    commentObj,
    userData,
    onCancelEdit,
    onSubmitEdit,
}) => {
    // TODO: Write a component similar to ReplyForm.
    // Basically almost the same, it will do almost the same, but pre-fill the input field with the comment's text and the attachment as well (if it exists).
    // And it will have its own submit that will go to /api/comments/edit_comment 
    // Everything else is mostly already done.

    return (
        <></>
    )
}

export default Edit;
