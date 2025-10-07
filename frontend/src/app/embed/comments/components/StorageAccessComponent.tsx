import { useEffect, useState } from "react";

export default function StorageAccessPrompt() {
  const [isFirefoxPopupOpen, setIsFirefoxPopupOpen] = useState(false);
  const [isSafariPopupOpen, setIsSafariPopupOpen] = useState(false);
  const [generalPopupOpen, setGeneralPopupOpen] = useState(false);

  // --- Helper functions ---
  const canUseLocalStorage = () => {
    try {
      const key = "__test__";
      localStorage.setItem(key, "1");
      const item = localStorage.getItem(key);
        if (item !== "1") {
            const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
            const isFirefox = /firefox/i.test(navigator.userAgent);

            if (!isSafari && !isFirefox) {
                setGeneralPopupOpen(true);
            }
            return false;
        }
      localStorage.removeItem(key);
      return true;
    } catch {
        const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
        const isFirefox = /firefox/i.test(navigator.userAgent);

        if (!isSafari && !isFirefox) {
            setGeneralPopupOpen(true);
        }
        return false;
    }
  };

  // --- Safari Storage Access ---
  const requestSafariAccess = async () => {
    try {
      if (document.requestStorageAccess) {
        await document.requestStorageAccess();
        console.log("✅ Safari: Storage access granted");
        setIsSafariPopupOpen(false);
      } else {
        console.warn("⚠️ Safari: requestStorageAccess not supported");
      }
    } catch {
      console.warn("⚠️ Safari: Storage access denied by user");
    }
  };

    useEffect(() => {
        // --- Firefox Enhanced Tracking Protection Check ---
        const checkFirefoxTrackingProtection = () => {
            const hasAccess = canUseLocalStorage();
            if (!hasAccess) {
            setIsFirefoxPopupOpen(true);
            } else {
            console.log("✅ Firefox: localStorage access confirmed");
            setIsFirefoxPopupOpen(false);
            }
        };

        const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
        const isFirefox = /firefox/i.test(navigator.userAgent);

        if (isSafari && document.hasStorageAccess) {
            document.hasStorageAccess().then((hasAccess) => {
            if (!hasAccess) setIsSafariPopupOpen(true);
            });
        }

        if (isFirefox) {
            checkFirefoxTrackingProtection();
        }
    }, []);

  return (
    <>
        {/* --- General Popup --- */}
        {generalPopupOpen && (
            <div 
                className="fixed top-1/4 z-[9999] rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-gray-300 px-6 py-5 w-[90%] max-w-md animate-fadeIn"
                style={{ 
                    left: '50%', 
                    transform: 'translate(-50%, -50%)' 
                }}
            >
                <p className="text-gray-900 mb-2 text-center" style={{ fontSize: '4rem' }}>
                    ⚠️
                </p>
                <p className="text-base text-gray-800 mb-4 text-center">
                We were unable to access local storage. Please ensure your browser settings allow it for this site.
                This is required for Yaply to operate properly. For more troubleshooting, contact us at hey@yaply.chat.
                </p>
            </div>
        )}

        {/* --- Safari Popup --- */}
        {isSafariPopupOpen && (
            <div 
                className="fixed top-1/4 z-[9999] rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-gray-300 px-6 py-5 w-[90%] max-w-md animate-fadeIn"
                style={{ 
                    left: '50%', 
                    transform: 'translate(-50%, -50%)' 
                }}
            >
                <p className="text-gray-900 mb-2 text-center" style={{ fontSize: '4rem' }}>
                    ⚠️
                </p>
                <p className="text-base text-gray-800 mb-4 text-center">
                We need special permission granted by you for Yaply to operate properly.
                </p>
                <div className="flex justify-center">
                <button
                    onClick={() => {
                        // Direct call from user gesture
                        if (document.requestStorageAccess) {
                        document.requestStorageAccess()
                            .then(() => {
                            console.log("✅ Safari: Storage access granted");
                            setIsSafariPopupOpen(false);
                            })
                            .catch(() => {
                            console.warn("⚠️ Safari: Storage access denied by user");
                            });
                        } else {
                        console.warn("⚠️ Safari: requestStorageAccess not supported");
                        }
                    }}
                    className="bg-blue-600 text-white px-5 py-2 rounded-xl text-base hover:bg-blue-700 transition"
                    >
                    OK
                </button>
                </div>
            </div>
        )}

        {/* --- Firefox Popup --- */}
        {isFirefoxPopupOpen && (
            <div 
                className="fixed top-1/4 z-[9999] rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-gray-300 px-6 py-5 w-[90%] max-w-md animate-fadeIn"
                style={{ 
                    left: '50%', 
                    transform: 'translate(-50%, -50%)' 
                }}
            >
                <p className="text-gray-900 mb-2 text-center" style={{ fontSize: '4rem' }}>
                    ⚠️
                </p>
                <p className="text-base text-gray-800 mb-4 text-center">
                In order for Yaply to work correctly, please toggle off{" "}
                <strong>Enhanced Tracking Protection</strong> for this site.
                </p>
                <div className="flex justify-center">
                <button
                    onClick={() => {
                    const interval = setInterval(() => {
                        if (canUseLocalStorage()) {
                        clearInterval(interval);
                        setIsFirefoxPopupOpen(false);
                        console.log("✅ Firefox: ETP disabled and storage available");
                        } else {
                        console.warn("⚠️ Still blocked by Enhanced Tracking Protection");
                        }
                    }, 2000);
                    }}
                    className="bg-blue-600 text-white px-5 py-2 rounded-xl text-base hover:bg-blue-700 transition"
                >
                    OK
                </button>
                </div>
            </div>
        )}


      {/* --- Simple fade animation --- */}
      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
            transform: translate(-50%, -10px);
          }
          to {
            opacity: 1;
            transform: translate(-50%, 0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }
      `}</style>
    </>
  );
}