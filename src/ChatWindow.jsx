import React, { useContext, useState, useRef } from "react";
import "./ChatWindow.css";
import Chat from "./Chat";
import MyContext from "./MyContext.jsx";
// import { ScaleLoader } from "react-spinners";
import Login from "./authComponenet/Login.jsx";
import SignUp from "./authComponenet/SignUp.jsx";

export default function ChatWindow() {
  const {
    prompt,
    setPrompt,

    currThreadId,
    setPrevChat,
    setNewChat,

    showAuth,
    setShowAuth,

    authPage,
    setAuthPage,

    currentUser,
    logoutUser,

    setAllThread,

    sidebarOpen,
    setSidebarOpen,
  } = useContext(MyContext);

  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const abortControllerRef = useRef(null);

  const stopGenerating = () => {
    abortControllerRef.current?.abort();
  };

  // GET REPLY

  const getReply = async () => {
    // Prevent multiple requests
    if (loading) return;

    // CHECK LOGIN
    const token = localStorage.getItem("token");

    if (!token) {
      setAuthPage("login");
      setShowAuth(true);
      return;
    }

    // CHECK INPUT
    if (!prompt.trim()) return;

    const currentPrompt = prompt.trim();

    // SHOW USER MESSAGE
    setPrevChat((prev) => [
      ...prev,
      {
        role: "user",
        content: currentPrompt,
      },
    ]);

    setPrompt("");
    setNewChat(false);
    setLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      // CALL BACKEND
      const response = await fetch(`${import.meta.env.VITE_API_URL}/api/chat`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: currentPrompt,
          threadId: currThreadId,
        }),
      });

      console.log("Chat API status:", response.status);

      // TOKEN EXPIRED
      if (response.status === 401) {
        logoutUser();
        setAuthPage("login");
        setShowAuth(true);
        return;
      }

      // BACKEND ERROR
      if (!response.ok) {
        const res = await response.json().catch(() => ({}));
        console.error("Chat API error:", res);
        return;
      }

      // CHECK STREAM
      if (!response.body) {
        console.error("Response body is not readable");
        return;
      }

      // CREATE EMPTY ASSISTANT MESSAGE
      setPrevChat((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "",
        },
      ]);

      // STREAM READER
      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let assistantReply = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        const chunk = decoder.decode(value, {
          stream: true,
        });

        assistantReply += chunk;

        // UPDATE EXISTING ASSISTANT MESSAGE
        setPrevChat((prev) => {
          const updated = [...prev];
          const lastIndex = updated.length - 1;

          if (lastIndex >= 0 && updated[lastIndex].role === "assistant") {
            updated[lastIndex] = {
              ...updated[lastIndex],
              content: assistantReply,
            };
          }

          return updated;
        });
      }

      // DECODE REMAINING DATA
      assistantReply += decoder.decode();

      // UPDATE FINAL RESPONSE
      setPrevChat((prev) => {
        const updated = [...prev];
        const lastIndex = updated.length - 1;

        if (lastIndex >= 0 && updated[lastIndex].role === "assistant") {
          updated[lastIndex] = {
            ...updated[lastIndex],
            content: assistantReply,
          };
        }

        return updated;
      });

      // ADD THREAD TO SIDEBAR
      setAllThread((prev) => {
        const alreadyExists = prev.some(
          (thread) => thread.threadId === currThreadId,
        );

        if (alreadyExists) {
          return prev;
        }

        return [
          ...prev,
          {
            threadId: currThreadId,
            title:
              currentPrompt.length > 25
                ? currentPrompt.slice(0, 25) + "..."
                : currentPrompt,
          },
        ];
      });
    } catch (err) {
      if (err.name !== "AbortError") {
        console.error(err);
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  // ==========================
  // PROFILE
  // ==========================

  const handleProfileClick = () => {
    setIsOpen((prev) => !prev);
  };

  // ==========================
  // ENTER KEY
  // ==========================

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      getReply();
    }
  };

  return (
    <>
      <div className="chat-window">
        {/* ==========================
            NAVBAR
        ========================== */}

        <div className="navbar">
          <div className="navbar-left">
            {/* Show toggle when sidebar is closed */}

            {!sidebarOpen && (
              <button
                className="window-toggle"
                onClick={() => setSidebarOpen(true)}
                aria-label="Show sidebar"
                title="Show sidebar"
              >
                <i className="fa-solid fa-table-columns"></i>
              </button>
            )}

            <span className="logoTitle">ChatGPT</span>
          </div>

          {/* ==========================
              USER ICON
          ========================== */}

          <div className="userIconDiv" onClick={handleProfileClick}>
            <span className="userIcon">
              {currentUser ? (
                currentUser.name.charAt(0).toUpperCase()
              ) : (
                <i className="fa-solid fa-user"></i>
              )}
            </span>
          </div>
        </div>

        {/* ==========================
            PROFILE DROPDOWN
        ========================== */}

        {isOpen && (
          <div className="dropdown">
            <div className="dropdownItem">
              <i className="fa-solid fa-cloud-arrow-up"></i>
              Upgrade Plan
            </div>

            <div className="dropdownItem">
              <i className="fa-solid fa-gear"></i>
              Settings
            </div>

            {/* ==========================
                NOT LOGGED IN
            ========================== */}

            {!currentUser && (
              <>
                <div
                  className="dropdownItem"
                  onClick={() => {
                    setIsOpen(false);
                    setAuthPage("signup");
                    setShowAuth(true);
                  }}
                >
                  <i className="fa-solid fa-user-plus"></i>
                  Sign Up
                </div>

                <div
                  className="dropdownItem"
                  onClick={() => {
                    setIsOpen(false);
                    setAuthPage("login");
                    setShowAuth(true);
                  }}
                >
                  <i className="fa-solid fa-right-to-bracket"></i>
                  Login
                </div>
              </>
            )}

            {/* ==========================
                LOGGED IN
            ========================== */}

            {currentUser && (
              <div
                className="dropdownItem"
                onClick={() => {
                  logoutUser();
                  setIsOpen(false);
                }}
              >
                <i className="fa-solid fa-right-from-bracket"></i>
                Logout
              </div>
            )}
          </div>
        )}

        {/* ==========================
            CHAT
        ========================== */}

        <Chat loading={loading} />

        {/* ==========================
            LOADING
        ========================== */}

        {/* THINKING INDICATOR */}

        {loading && (
          <div className="thinking-container">
            <div className="thinking-icon">
              <span className="sparkle-icon">✦</span>
            </div>

            <div className="thinking-content">
              <div className="thinking-title">
                Generating response...
                <span className="thinking-dots">
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              </div>

              <p>Preparing the best response for you...</p>
            </div>
          </div>
        )}

        {/* ==========================
            INPUT
        ========================== */}

        <div className="chatInput">
          <div className="inputBox">
            <input
              type="text"
              placeholder="Ask anything..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading}
            />

            {loading ? (
              <div id="stop" onClick={stopGenerating} title="Stop generating">
                <i className="fa-solid fa-stop"></i>
              </div>
            ) : (
              <div id="submit" onClick={getReply}>
                <i className="fa-solid fa-paper-plane"></i>
              </div>
            )}
          </div>

          <p className="info">
            ChatGPT can make mistakes. Consider checking important information.
          </p>
        </div>
      </div>

      {/* ==========================
          AUTH OVERLAY
      ========================== */}

      {showAuth && (
        <div className="auth-overlay">
          {authPage === "login" ? <Login /> : <SignUp />}
        </div>
      )}
    </>
  );
}
