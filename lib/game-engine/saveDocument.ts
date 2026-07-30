import type { SupabaseClient } from "@supabase/supabase-js";

import type { Json } from "@/types/database.types";

import { prepareDocumentForAgePolicy } from "./agePolicy";
import { normalizeGameDocument } from "./document";
import type { GameDocument, GameDocumentIssue } from "./types";
import { resolveActivePseudonym } from "../projects/resolveActivePseudonym";
import {
  type StarterChildProfile,
  validatedStarterAgeBandFromChild,
} from "../starter-prompts/ageBand";

export const GAME_DOCUMENT_CHANGED_ERROR =
  "This game changed while you were editing. Reload it and try again.";
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
      versionId: string | null;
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

type CreateStarterProjectRow = {
  project_id: string;
  game_document_id: string;
  version_id: string;
  version: number;
};

declare const trustedYoungArcadeBaselineBrand: unique symbol;
declare const trustedYoungArcadeHazardTypeAdditionBaselineBrand: unique symbol;
declare const trustedYoungArcadeHistoricalBaselineBrand: unique symbol;

export type TrustedYoungArcadeInitialBaseline = {
  readonly [trustedYoungArcadeBaselineBrand]: true;
};

const trustedYoungArcadeBaselines = new WeakMap<object, GameDocument>();
export type TrustedYoungArcadeHazardTypeAdditionBaseline = {
  readonly [trustedYoungArcadeHazardTypeAdditionBaselineBrand]: true;
};
const trustedYoungArcadeHazardTypeAdditionBaselines = new WeakMap<
  object,
  GameDocument
>();
export type TrustedYoungArcadeHistoricalBaseline = {
  readonly [trustedYoungArcadeHistoricalBaselineBrand]: true;
};
const trustedYoungArcadeHistoricalBaselines = new WeakMap<
  object,
  GameDocument
>();

export function createTrustedYoungArcadeInitialBaseline(
  document: GameDocument,
): TrustedYoungArcadeInitialBaseline {
  const token = Object.freeze({}) as TrustedYoungArcadeInitialBaseline;
  trustedYoungArcadeBaselines.set(token, structuredClone(document));
  return token;
}

export function createTrustedYoungArcadeHazardTypeAdditionBaseline(
  document: GameDocument,
): TrustedYoungArcadeHazardTypeAdditionBaseline {
  const token = Object.freeze(
    {},
  ) as TrustedYoungArcadeHazardTypeAdditionBaseline;
  trustedYoungArcadeHazardTypeAdditionBaselines.set(
    token,
    structuredClone(document),
  );
  return token;
}

export function createTrustedYoungArcadeHistoricalBaseline(
  document: GameDocument,
): TrustedYoungArcadeHistoricalBaseline {
  const token = Object.freeze({}) as TrustedYoungArcadeHistoricalBaseline;
  trustedYoungArcadeHistoricalBaselines.set(token, structuredClone(document));
  return token;
}

export async function createStarterProjectWithInitialDocumentForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    name,
    templateId,
    document,
    trustedYoungArcadeInitialBaseline,
  }: {
    authUserId: string;
    activeChildId: string;
    name: string;
    templateId: string;
    document: GameDocument;
    trustedYoungArcadeInitialBaseline?: TrustedYoungArcadeInitialBaseline;
  },
): Promise<
  | {
      ok: true;
      projectId: string;
      gameDocumentId: string;
      versionId: string;
      version: number;
      document: GameDocument;
    }
  | { ok: false; error: string; issues?: GameDocumentIssue[] }
> {
  const pseudonymId = await resolveActivePseudonym(admin, {
    authUserId,
    activeChildId,
  });
  const { data: childProfile, error: childError } = await admin
    .from("child_profiles")
    .select("age_bracket, birth_year")
    .eq("id", activeChildId)
    .maybeSingle();
  if (childError || !childProfile) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  const ageBand = validatedStarterAgeBandFromChild(
    childProfile as StarterChildProfile,
  );
  if (!ageBand) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  const prepared = prepareDocumentForAgePolicy({
    candidate: document,
    currentDocument: null,
    ageBand,
    trustedInitialDocument: trustedYoungArcadeInitialBaseline
      ? (trustedYoungArcadeBaselines.get(trustedYoungArcadeInitialBaseline) ??
        null)
      : null,
  });
  if (!prepared.ok) {
    return prepared;
  }
  const normalized = normalizeGameDocument(prepared.document);
  if (!normalized.ok) {
    return {
      ok: false,
      error: "Invalid game document.",
      issues: normalized.issues,
    };
  }

  const { data, error } = await admin
    .rpc("create_starter_project_with_document", {
      p_pseudonym_id: pseudonymId,
      p_name: name,
      p_genre: "top_down",
      p_template_id: templateId,
      p_schema_version: normalized.document.schemaVersion,
      p_document: toJson(normalized.document),
    })
    .single();
  if (error || !data) {
    return {
      ok: false,
      error: `Failed to create starter project: ${error?.message ?? "No project returned."}`,
    };
  }
  const created = data as CreateStarterProjectRow;
  const savedDocument = {
    ...normalized.document,
    metadata: {
      ...normalized.document.metadata,
      documentVersion: created.version,
    },
  };

  return {
    ok: true,
    projectId: created.project_id,
    gameDocumentId: created.game_document_id,
    versionId: created.version_id,
    version: created.version,
    document: savedDocument,
  };
}

export async function saveGameDocumentForUser(
  admin: SupabaseClient,
  {
    authUserId,
    activeChildId,
    projectId,
    document,
    expectedVersionId,
    trustedYoungArcadeInitialBaseline,
    trustedYoungArcadeHazardTypeAdditionBaseline,
    trustedYoungArcadeHistoricalBaseline,
  }: {
    authUserId: string;
    activeChildId: string;
    projectId: string;
    document: GameDocument;
    expectedVersionId: string | null;
    trustedYoungArcadeInitialBaseline?: TrustedYoungArcadeInitialBaseline;
    trustedYoungArcadeHazardTypeAdditionBaseline?: TrustedYoungArcadeHazardTypeAdditionBaseline;
    trustedYoungArcadeHistoricalBaseline?: TrustedYoungArcadeHistoricalBaseline;
  },
): Promise<SaveGameDocumentResult> {
  if (expectedVersionId !== null && !UUID_RE.test(expectedVersionId)) {
    return { ok: false, error: GAME_DOCUMENT_CHANGED_ERROR };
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

  const { data: childProfile, error: childError } = await admin
    .from("child_profiles")
    .select("age_bracket, birth_year")
    .eq("id", activeChildId)
    .maybeSingle();
  if (childError || !childProfile) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  const current = await loadOwnedGameDocument(admin, projectId);
  if (!current.ok) {
    return current;
  }
  const ageBand = validatedStarterAgeBandFromChild(
    childProfile as StarterChildProfile,
  );
  if (!ageBand) {
    return { ok: false, error: "Could not verify this game's age settings." };
  }
  const prepared = prepareDocumentForAgePolicy({
    candidate: document,
    currentDocument: current.document,
    ageBand,
    trustedInitialDocument: trustedYoungArcadeInitialBaseline
      ? (trustedYoungArcadeBaselines.get(trustedYoungArcadeInitialBaseline) ??
        null)
      : null,
    trustedHazardTypeAdditionDocument:
      trustedYoungArcadeHazardTypeAdditionBaseline
        ? (trustedYoungArcadeHazardTypeAdditionBaselines.get(
            trustedYoungArcadeHazardTypeAdditionBaseline,
          ) ?? null)
        : null,
    trustedHistoricalDocument: trustedYoungArcadeHistoricalBaseline
      ? (trustedYoungArcadeHistoricalBaselines.get(
          trustedYoungArcadeHistoricalBaseline,
        ) ?? null)
      : null,
  });
  if (!prepared.ok) {
    return prepared;
  }
  const normalized = normalizeGameDocument(prepared.document);
  if (!normalized.ok) {
    return {
      ok: false,
      error: "Invalid game document.",
      issues: normalized.issues,
    };
  }

  const { data, error } = await admin
    .rpc("save_game_document_version", {
      p_project_id: projectId,
      p_pseudonym_id: pseudonymId,
      p_schema_version: normalized.document.schemaVersion,
      p_document: toJson(normalized.document),
      p_expected_version_id: expectedVersionId,
    })
    .single();
  if (error || !data) {
    if (error?.message.includes("GAME_DOCUMENT_VERSION_CONFLICT")) {
      return {
        ok: false,
        error: GAME_DOCUMENT_CHANGED_ERROR,
      };
    }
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

  return loadOwnedGameDocument(admin, projectId);
}

async function loadOwnedGameDocument(
  admin: SupabaseClient,
  projectId: string,
): Promise<LoadGameDocumentResult> {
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
    return { ok: true, document: null, version: null, versionId: null };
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
    versionId: documentRoot.current_version_id,
  };
}
