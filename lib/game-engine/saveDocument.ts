import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/types/database.types";

import { normalizeGameDocument } from "./document";
import type { GameDocument, GameDocumentIssue } from "./types";
import { resolveActivePseudonym } from "../projects/resolveActivePseudonym";

export type SaveGameDocumentResult =
  | {
      ok: true;
      gameDocumentId: string;
      versionId: string;
      version: number;
      document: GameDocument;
    }
  | {
      ok: false;
      error: string;
      issues?: GameDocumentIssue[];
    };

export type LoadGameDocumentResult =
  | {
      ok: true;
      document: GameDocument | null;
      version: number | null;
    }
  | {
      ok: false;
      error: string;
      issues?: GameDocumentIssue[];
    };

const toJson = (document: GameDocument): Json =>
  JSON.parse(JSON.stringify(document)) as Json;

const fromJson = (value: Json): unknown => JSON.parse(JSON.stringify(value));

type SaveGameDocumentVersionRow = {
  game_document_id: string;
  version_id: string;
  version: number;
};

export async function saveGameDocumentForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    projectId,
    document,
  }: {
    authUserId: string;
    activeChildId: string;
    projectId: string;
    document: GameDocument;
  },
): Promise<SaveGameDocumentResult> {
  const normalized = normalizeGameDocument(document);
  if (!normalized.ok) {
    return {
      ok: false,
      error: "Invalid game document.",
      issues: normalized.issues,
    };
  }

  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });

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

  const { data, error } = await admin
    .rpc("save_game_document_version", {
      p_project_id: projectId,
      p_pseudonym_id: pseudonymId,
      p_schema_version: normalized.document.schemaVersion,
      p_document: toJson(normalized.document),
    })
    .single();
  if (error || !data) {
    return {
      ok: false,
      error: `Failed to save game document: ${error?.message ?? "No version returned."}`,
    };
  }
  const savedVersion = data as SaveGameDocumentVersionRow;
  const savedDocument = {
    ...normalized.document,
    metadata: {
      ...normalized.document.metadata,
      documentVersion: savedVersion.version,
    },
  };

  return {
    ok: true,
    gameDocumentId: savedVersion.game_document_id,
    versionId: savedVersion.version_id,
    version: savedVersion.version,
    document: savedDocument,
  };
}

export async function loadGameDocumentForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    projectId,
  }: {
    authUserId: string;
    activeChildId: string;
    projectId: string;
  },
): Promise<LoadGameDocumentResult> {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });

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

  const { data: documentRoot, error: documentError } = await admin
    .from("game_documents")
    .select("current_version_id")
    .eq("project_id", projectId)
    .maybeSingle();
  if (documentError) {
    return {
      ok: false,
      error: `Failed to load game document: ${documentError.message}`,
    };
  }
  if (!documentRoot?.current_version_id) {
    return { ok: true, document: null, version: null };
  }

  const { data: version, error: versionError } = await admin
    .from("game_document_versions")
    .select("version, document")
    .eq("id", documentRoot.current_version_id)
    .maybeSingle();
  if (versionError) {
    return {
      ok: false,
      error: `Failed to load game document version: ${versionError.message}`,
    };
  }
  if (!version) {
    return {
      ok: false,
      error: "Saved game document version not found.",
    };
  }

  const normalized = normalizeGameDocument(fromJson(version.document));
  if (!normalized.ok) {
    return {
      ok: false,
      error: "Saved game document is invalid.",
      issues: normalized.issues,
    };
  }

  return {
    ok: true,
    document: normalized.document,
    version: version.version,
  };
}
