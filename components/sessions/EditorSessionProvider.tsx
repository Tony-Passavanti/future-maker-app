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

type EditorSessionEntry = {
  sessionId: string | null;
  openPromise: Promise<Awaited<ReturnType<typeof openEditorSession>>> | null;
  refCount: number;
  closeTimer: ReturnType<typeof setTimeout> | null;
};

const editorSessionEntries = new Map<string, EditorSessionEntry>();

function acquireEditorSessionEntry(
  projectId: string,
  initialSessionId: string | null,
): EditorSessionEntry {
  let entry = editorSessionEntries.get(projectId);
  if (!entry) {
    entry = {
      sessionId: initialSessionId,
      openPromise: null,
      refCount: 0,
      closeTimer: null,
    };
    editorSessionEntries.set(projectId, entry);
  } else if (!entry.sessionId && initialSessionId) {
    entry.sessionId = initialSessionId;
  }

  if (entry.closeTimer) {
    clearTimeout(entry.closeTimer);
    entry.closeTimer = null;
  }
  entry.refCount += 1;
  return entry;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

function scheduleEditorSessionRelease(
  projectId: string,
  entry: EditorSessionEntry,
) {
  entry.refCount = Math.max(0, entry.refCount - 1);
  if (entry.refCount > 0 || entry.closeTimer) {
    return;
  }

  entry.closeTimer = setTimeout(() => {
    entry.closeTimer = null;
    if (entry.refCount > 0) {
      return;
    }

    const closeAndForget = (sessionId: string) => {
      editorSessionEntries.delete(projectId);
      void closeEditorSession(sessionId).catch((error) => {
        console.warn("Failed to close editor session:", error);
      });
    };

    if (entry.sessionId) {
      closeAndForget(entry.sessionId);
      return;
    }

    const pendingOpen = entry.openPromise;
    if (!pendingOpen) {
      editorSessionEntries.delete(projectId);
      return;
    }

    void pendingOpen.then((result) => {
      if (entry.refCount > 0 || editorSessionEntries.get(projectId) !== entry) {
        return;
      }
      editorSessionEntries.delete(projectId);
      if (result.ok) {
        void closeEditorSession(result.sessionId).catch((error) => {
          console.warn("Failed to close orphaned editor session:", error);
        });
      }
    });
  }, 0);
}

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
// not flicker through null on first paint. The tracker reuses that row,
// and it also deduplicates React Strict Mode's dev-only remount cycle.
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
    const entry = acquireEditorSessionEntry(projectId, initialSessionId);

    if (entry.sessionId) {
      sessionIdRef.current = entry.sessionId;
      const resolvedSessionId = entry.sessionId;
      void Promise.resolve().then(() => {
        if (!cancelled) {
          setSessionId(resolvedSessionId);
        }
      });
    } else {
      if (!entry.openPromise) {
        entry.openPromise = openEditorSession(projectId)
          .then((result) => {
            entry.openPromise = null;
            if (result.ok) {
              entry.sessionId = result.sessionId;
            }
            return result;
          })
          .catch((error: unknown) => {
            entry.openPromise = null;
            return {
              ok: false,
              error: `Failed to open editor session: ${errorMessage(error)}`,
            };
          });
      }

      void entry.openPromise.then((result) => {
        if (cancelled) {
          return;
        }
        if (!result.ok) {
          console.warn("Failed to open editor session:", result.error);
          return;
        }
        sessionIdRef.current = result.sessionId;
        setSessionId(result.sessionId);
      });
    }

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
      sessionIdRef.current = null;
      scheduleEditorSessionRelease(projectId, entry);
    };
  }, [initialSessionId, projectId]);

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
