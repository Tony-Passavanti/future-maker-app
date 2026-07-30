import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/types/database.types";

import { normalizeGameDocument } from "./document";
import { logV1GameVersionRestore } from "./logging";
import {
  createTrustedYoungArcadeHistoricalBaseline,
  saveGameDocumentForUser,
} from "./saveDocument";
import type { GameDocument, GameDocumentIssue } from "./types";
import {
  ChildOwnershipError,
  resolveActivePseudonym,
} from "../projects/resolveActivePseudonym";
import { validateActiveSessionForPseudonym } from "../sessions/validateActiveSession";

export type RestoreGameDocumentVersionResult =
  | {
      ok: true;
      gameDocumentId: string;
      versionId: string;
      document: GameDocument;
      restoredFromVersion: number;
      newVersion: number;
    }
  | {
      ok: false;
      error: string;
      issues?: GameDocumentIssue[];
    };

type DocumentRootRow = {
  id: string;
  current_version_id: string | null;
};

type VersionRow = {
  id: string;
  version: number;
  document: Json;
};

const fromJson = (value: Json): unknown => JSON.parse(JSON.stringify(value));

export async function restoreGameDocumentVersionForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    projectId,
    versionId,
    expectedVersionId,
    sessionId,
  }: {
    authUserId: string;
    activeChildId: string;
    projectId: string;
    versionId: string;
    expectedVersionId: string;
    sessionId: string | null;
  },
): Promise<RestoreGameDocumentVersionResult> {
  let pseudonymId: string;
  try {
    pseudonymId = await resolveActivePseudonym(admin, {
      authUserId,
      activeChildId,
    });
  } catch (error) {
    if (error instanceof ChildOwnershipError) {
      return { ok: false, error: "Project not found." };
    }
    throw error;
  }

  const { data: project, error: projectError } = await admin
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("pseudonym_id", pseudonymId)
    .maybeSingle();
  if (projectError) {
    return {
      ok: false,
      error: `Failed to load project: ${projectError.message}`,
    };
  }
  if (!project) {
    return { ok: false, error: "Project not found." };
  }

  const activeSession = await validateActiveSessionForPseudonym(admin, {
    sessionId,
    pseudonymId,
    projectId,
    requireSession: true,
  });
  if (!activeSession.ok) {
    return activeSession;
  }
  if (!activeSession.sessionId) {
    return { ok: false, error: "Active session not found." };
  }

  const { data: documentRootData, error: documentError } = await admin
    .from("game_documents")
    .select("id, current_version_id")
    .eq("project_id", projectId)
    .maybeSingle();
  if (documentError) {
    return {
      ok: false,
      error: `Failed to load game document: ${documentError.message}`,
    };
  }
  if (!documentRootData) {
    return {
      ok: false,
      error: "Saved game document version not found.",
    };
  }

  const documentRoot = documentRootData as DocumentRootRow;
  const { data: versionData, error: versionError } = await admin
    .from("game_document_versions")
    .select("id, version, document")
    .eq("id", versionId)
    .eq("game_document_id", documentRoot.id)
    .maybeSingle();
  if (versionError) {
    return {
      ok: false,
      error: `Failed to load game document version: ${versionError.message}`,
    };
  }
  if (!versionData) {
    return {
      ok: false,
      error: "Saved game document version not found.",
    };
  }

  const version = versionData as VersionRow;
  const normalized = normalizeGameDocument(fromJson(version.document));
  if (!normalized.ok) {
    return {
      ok: false,
      error: "Saved game document version is invalid.",
      issues: normalized.issues,
    };
  }

  const saveResult = await saveGameDocumentForUser(admin, {
    authUserId,
    activeChildId,
    projectId,
    document: normalized.document,
    expectedVersionId,
    trustedYoungArcadeHistoricalBaseline:
      createTrustedYoungArcadeHistoricalBaseline(normalized.document),
  });
  if (!saveResult.ok) {
    return saveResult;
  }

  try {
    await logV1GameVersionRestore(admin, {
      childProfileId: activeChildId,
      projectId,
      sessionId: activeSession.sessionId,
      gameDocumentId: saveResult.gameDocumentId,
      restoredVersionId: version.id,
      newVersionId: saveResult.versionId,
      restoredFromVersion: version.version,
      newVersion: saveResult.version,
    });
  } catch (error) {
    console.warn("Failed to log V1 game document restore:", error);
  }

  return {
    ok: true,
    gameDocumentId: saveResult.gameDocumentId,
    versionId: saveResult.versionId,
    document: saveResult.document,
    restoredFromVersion: version.version,
    newVersion: saveResult.version,
  };
}
