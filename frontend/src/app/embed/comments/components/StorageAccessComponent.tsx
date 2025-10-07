import { useEffect, useState } from "react";

export default function StorageAccessPrompt() {
  const [isFirefoxPopupOpen, setIsFirefoxPopupOpen] = useState(false);
  //const [isSafariPopupOpen, setIsSafariPopupOpen] = useState(false);
  const [generalPopupOpen, setGeneralPopupOpen] = useState(false);

  // --- Helper functions ---
  const canUseLocalStorage = () => {
    try {
      const key = "__test__";
      localStorage.setItem(key, "1");
      const item = localStorage.getItem(key);
      localStorage.removeItem(key);
      return item === "1";
    } catch {
      return false;
    }
  };

  useEffect(() => {
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const isFirefox = /firefox/i.test(navigator.userAgent);

    // Check Firefox ETP
    console.log("Checking Firefox");
    console.log("is firefox", isFirefox);
    const canUseLocalStorageFirefox = canUseLocalStorage();
    console.log("can use local storage firefox", canUseLocalStorageFirefox);
    if (isFirefox && !canUseLocalStorage()) {
        console.log("Firefox: Showing popup")
      setIsFirefoxPopupOpen(true);
    }

    // Safari: always show the popup immediately if inside iframe
    if (isSafari && window.self !== window.top && typeof document.requestStorageAccess === "function") {
        //setIsSafariPopupOpen(true);
    }

    // General storage failure (non-Safari, non-Firefox)
    if (!isSafari && !isFirefox && !canUseLocalStorage()) {
      setGeneralPopupOpen(true);
    }
  }, []);

  // --- Safari Button Handler ---
  /*const handleSafariGrant = () => {
    if (document.requestStorageAccess) {
      document.requestStorageAccess()
        .then(() => {
          alert("✅ Safari: Storage access granted");
          setIsSafariPopupOpen(false);
        })
        .catch(() => {
          alert("⚠️ Safari: Storage access denied by user");
        });
    } else {
      alert("⚠️ Safari: requestStorageAccess not supported");
    }
  };*/

  return (
    <>
      {/* --- General Popup --- */}
      {generalPopupOpen && (
        <div className="fixed top-1/4 z-[9999] rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-gray-300 px-6 py-5 w-[90%] max-w-md animate-fadeIn"
             style={{ left: '50%', transform: 'translate(-50%, -50%)' }}>
          <p className="text-gray-900 mb-2 text-center" style={{ fontSize: '4rem' }}>⚠️</p>
          <p className="text-base text-gray-800 mb-4 text-center">
            We were unable to access local storage. Please allow it for this site.
          </p>
        </div>
      )}

      {/* --- Safari Popup --- */}
      {/*{isSafariPopupOpen && (
        <div className="fixed top-1/4 z-[9999] rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-gray-300 px-6 py-5 w-[90%] max-w-md animate-fadeIn"
             style={{ left: '50%', transform: 'translate(-50%, -50%)' }}>
          <p className="text-gray-900 mb-2 text-center" style={{ fontSize: '4rem' }}>⚠️</p>
          <p className="text-base text-gray-800 mb-4 text-center">
            We need special permission for Yaply to operate properly.
          </p>
          <div className="flex justify-center">
            <button
              onClick={handleSafariGrant}
              className="bg-blue-600 text-white px-5 py-2 rounded-xl text-base hover:bg-blue-700 transition">
              OK
            </button>
          </div>
        </div>
      )}*/}

      {/* --- Firefox Popup --- */}
      {isFirefoxPopupOpen && (
        <div className="fixed top-1/4 z-[9999] rounded-2xl bg-white/95 backdrop-blur-md shadow-xl border border-gray-300 px-6 py-5 w-[90%] max-w-md animate-fadeIn"
             style={{ left: '50%', transform: 'translate(-50%, -50%)' }}>
          <p className="text-gray-900 mb-2 text-center" style={{ fontSize: '4rem' }}>⚠️</p>
          <p className="text-base text-gray-800 mb-4 text-center">
            Please disable Enhanced Tracking Protection for this site.
          </p>
          <div className="flex justify-center">
            <button
              onClick={() => {
                const interval = setInterval(() => {
                  if (canUseLocalStorage()) {
                    clearInterval(interval);
                    setIsFirefoxPopupOpen(false);
                    console.log("✅ Firefox: ETP disabled and storage available");
                  }
                }, 2000);
              }}
              className="bg-blue-600 text-white px-5 py-2 rounded-xl text-base hover:bg-blue-700 transition">
              OK
            </button>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translate(-50%, -10px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .animate-fadeIn { animation: fadeIn 0.3s ease-out forwards; }
      `}</style>
    </>
  );
}
