import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/types/database.types";

import { normalizeGameDocument } from "./document";
import type { GameDocument } from "./types";
import {
  ChildOwnershipError,
  resolveActivePseudonym,
} from "../projects/resolveActivePseudonym";

export type GameDocumentVersionSummary = {
  versionId: string;
  version: number;
  createdAt: string;
  isCurrent: boolean;
  title: string;
  summary: string;
};

export type ListGameDocumentVersionsResult =
  | { ok: true; versions: GameDocumentVersionSummary[] }
  | { ok: false; error: string };

type DocumentRootRow = {
  id: string;
  current_version_id: string | null;
};

type VersionRow = {
  id: string;
  version: number;
  created_at: string;
  document: Json;
};

const fromJson = (value: Json): unknown => JSON.parse(JSON.stringify(value));

export async function listGameDocumentVersionsForUser(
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
): Promise<ListGameDocumentVersionsResult> {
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
    return { ok: true, versions: [] };
  }

  const documentRoot = documentRootData as DocumentRootRow;
  const { data: versionData, error: versionError } = await admin
    .from("game_document_versions")
    .select("id, version, created_at, document")
    .eq("game_document_id", documentRoot.id)
    .order("version", { ascending: true });
  if (versionError) {
    return {
      ok: false,
      error: `Failed to load game document versions: ${versionError.message}`,
    };
  }

  const rows = (versionData ?? []) as VersionRow[];
  const normalizedRows: Array<{
    row: VersionRow;
    document: GameDocument;
  }> = [];

  for (const row of rows) {
    const normalized = normalizeGameDocument(fromJson(row.document));
    if (!normalized.ok) {
      if (row.id !== documentRoot.current_version_id) {
        console.warn(
          `Skipping invalid archived game document version ${row.id}.`,
        );
        continue;
      }

      return {
        ok: false,
        error: "Saved game document version is invalid.",
      };
    }

    normalizedRows.push({ row, document: normalized.document });
  }

  return {
    ok: true,
    versions: normalizedRows
      .map(({ row, document }, index) => {
        const previousDocument = normalizedRows[index - 1]?.document ?? null;

        return {
          versionId: row.id,
          version: row.version,
          createdAt: row.created_at,
          isCurrent: row.id === documentRoot.current_version_id,
          title: `Version ${row.version}`,
          summary: summarizeVersion(document, previousDocument, row.version),
        };
      })
      .toReversed(),
  };
}

function summarizeVersion(
  document: GameDocument,
  previousDocument: GameDocument | null,
  version: number,
): string {
  if (version === 1 || !previousDocument) {
    return "Created first game";
  }

  if (playerSpeed(document) !== playerSpeed(previousDocument)) {
    return "Changed player speed";
  }

  if (document.scenes.length > previousDocument.scenes.length) {
    return "Added a scene";
  }

  if (entityCount(document) > entityCount(previousDocument)) {
    return "Added game objects";
  }

  if (document.title !== previousDocument.title) {
    return "Renamed game";
  }

  return "Saved game version";
}

function playerSpeed(document: GameDocument): number | null {
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  const player = startScene?.entities.find((entity) => entity.kind === "player");

  return player?.components.playerControl?.speed ?? null;
}

function entityCount(document: GameDocument): number {
  return document.scenes.reduce(
    (total, scene) => total + scene.entities.length,
    0,
  );
}
