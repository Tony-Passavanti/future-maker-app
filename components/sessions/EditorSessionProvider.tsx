"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  closeEditorSession,
  openEditorSession,
} from "@/app/(app)/games/[id]/actions";

type EditorSessionProviderProps = {
  projectId: string;
  initialSessionId?: string | null;
  children: ReactNode;
};

const EditorSessionContext = createContext<string | null>(null);

// Wraps the editor page. Tracks one sessions row per editor sitting:
// opens on mount; closes on unmount via the server action; also fires
// navigator.sendBeacon to the close route handler on pagehide so a tab
// close or hard refresh still terminates the session. The active
// sessions.id is exposed to descendant components via React Context so
// downstream call sites (play-mode, chatty edits, image gens, safety
// events) can attribute their event rows to the session.
//
// `initialSessionId` is the value the page resolved on the server (via
// findActiveSessionId on the editor route). It seeds the context so a
// reload that happens while a previous session row is still open does
// not flicker through null on first paint. The tracker still opens a
// fresh row on mount and the new id replaces the seed once it resolves.
//
// closeSessionForUser is idempotent so the unmount close racing the
// beacon does not corrupt ended_at.
export function EditorSessionProvider({
  projectId,
  initialSessionId = null,
  children,
}: EditorSessionProviderProps) {
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId);
  const sessionIdRef = useRef<string | null>(initialSessionId);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const result = await openEditorSession(projectId);
      if (!result.ok) {
        if (!cancelled) {
          console.warn("Failed to open editor session:", result.error);
        }
        return;
      }
      // If the editor unmounted while the open call was in flight,
      // close the row immediately so the user does not leave an orphan
      // open session behind. closeSessionForUser is idempotent.
      if (cancelled) {
        void closeEditorSession(result.sessionId).catch((error) => {
          console.warn("Failed to close orphaned editor session:", error);
        });
        return;
      }
      sessionIdRef.current = result.sessionId;
      setSessionId(result.sessionId);
    })();

    function handlePageHide() {
      const id = sessionIdRef.current;
      if (!id) return;
      const blob = new Blob([JSON.stringify({ sessionId: id })], {
        type: "application/json",
      });
      navigator.sendBeacon("/api/sessions/close", blob);
    }

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      cancelled = true;
      window.removeEventListener("pagehide", handlePageHide);
      const id = sessionIdRef.current;
      if (id) {
        sessionIdRef.current = null;
        void closeEditorSession(id).catch((error) => {
          console.warn("Failed to close editor session:", error);
        });
      }
    };
  }, [projectId]);

  return (
    <EditorSessionContext.Provider value={sessionId}>
      {/* Hidden marker so E2E tests can read the resolved session id
          from the DOM without racing the open server action. */}
      <span
        data-testid="editor-session-id"
        data-session-id={sessionId ?? ""}
        hidden
      />
      {children}
    </EditorSessionContext.Provider>
  );
}

// Returns the active editor sessions.id once openEditorSession has
// resolved (or the server-resolved seed value if a row was already
// open at render time), or null while the open call is in flight on a
// cold start. Descendant call sites that log events should pass this
// value through to their server action so the resulting row carries
// session_id.
export function useEditorSessionId(): string | null {
  return useContext(EditorSessionContext);
}
