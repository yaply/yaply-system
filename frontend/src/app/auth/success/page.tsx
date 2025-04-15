"use client";
import { useEffect } from "react";

const SuccessPage = () => {
  useEffect(() => {
    window.close();
  }, []);

  return null;
};

export default SuccessPage;
