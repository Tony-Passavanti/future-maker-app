import { normalizeGameDocument } from "./document";
import { applyGameDocumentOperation } from "./operations";
import type {
  GameDocument,
  GameDocumentIssue,
  GameDocumentOperation,
} from "./types";

const MAX_CHATTY_EDITS = 6;

type ChattyDocumentEdit = {
  type: "changeEntityColor";
  target: "player";
  color: string;
};

export type ChattyDocumentEditPayload = {
  schema_version: 1;
  edits: ChattyDocumentEdit[];
};

export type ChattyDocumentOperationResult =
  | {
      ok: true;
      operations: GameDocumentOperation[];
    }
  | {
      ok: false;
      issues: GameDocumentIssue[];
    };

export const convertChattyEditsToDocumentOperations = (
  document: GameDocument,
  payload: unknown,
): ChattyDocumentOperationResult => {
  const normalized = normalizeGameDocument(document);
  if (!normalized.ok) {
    return normalized;
  }

  const parsed = parsePayload(payload);
  if (!parsed.ok) {
    return parsed;
  }

  const operations: GameDocumentOperation[] = [];
  let validationDocument = normalized.document;

  for (const edit of parsed.payload.edits) {
    const operation = convertEdit(validationDocument, edit);
    if (!operation.ok) {
      return operation;
    }

    const validation = applyGameDocumentOperation(
      validationDocument,
      operation.operation,
    );
    if (!validation.ok) {
      return validation;
    }

    operations.push(operation.operation);
    validationDocument = validation.document;
  }

  return { ok: true, operations };
};

const parsePayload = (
  payload: unknown,
):
  | { ok: true; payload: ChattyDocumentEditPayload }
  | { ok: false; issues: GameDocumentIssue[] } => {
  if (!isRecord(payload) || payload.schema_version !== 1) {
    return invalidPayload(
      "schema_version",
      "Payload schema_version must be 1.",
    );
  }

  if (
    !Array.isArray(payload.edits) ||
    payload.edits.length < 1 ||
    payload.edits.length > MAX_CHATTY_EDITS
  ) {
    return invalidPayload(
      "edits",
      `Payload edits must include 1 to ${MAX_CHATTY_EDITS} items.`,
    );
  }

  const edits: ChattyDocumentEdit[] = [];
  for (const [index, edit] of payload.edits.entries()) {
    const parsed = parseEdit(edit, `edits.${index}`);
    if (!parsed.ok) {
      return parsed;
    }
    edits.push(parsed.edit);
  }

  return {
    ok: true,
    payload: {
      schema_version: 1,
      edits,
    },
  };
};

const parseEdit = (
  edit: unknown,
  path: string,
):
  | { ok: true; edit: ChattyDocumentEdit }
  | { ok: false; issues: GameDocumentIssue[] } => {
  if (!isRecord(edit) || edit.type !== "changeEntityColor") {
    return invalidPayload(path, "Unsupported V1 Chatty edit type.");
  }

  if (edit.target !== "player") {
    return invalidPayload(`${path}.target`, 'Edit target must be "player".');
  }

  if (typeof edit.color !== "string") {
    return invalidPayload(`${path}.color`, "Edit color must be a string.");
  }

  return {
    ok: true,
    edit: {
      type: "changeEntityColor",
      target: "player",
      color: edit.color,
    },
  };
};

const convertEdit = (
  document: GameDocument,
  edit: ChattyDocumentEdit,
):
  | { ok: true; operation: GameDocumentOperation }
  | { ok: false; issues: GameDocumentIssue[] } => {
  const entityId = resolvePlayerEntityId(document);
  if (!entityId) {
    return {
      ok: false,
      issues: [
        {
          path: "target",
          code: "missing_reference",
          message: "Edit target must resolve to an existing entity.",
        },
      ],
    };
  }

  return {
    ok: true,
    operation: {
      type: "changeEntityColor",
      entityId,
      color: edit.color,
    },
  };
};

const resolvePlayerEntityId = (document: GameDocument): string | null => {
  const startScene = document.scenes.find(
    (scene) => scene.id === document.startSceneId,
  );
  const player = startScene?.entities.find(
    (entity) => entity.kind === "player",
  );
  return player?.id ?? null;
};

const invalidPayload = (
  path: string,
  message: string,
): { ok: false; issues: GameDocumentIssue[] } => ({
  ok: false,
  issues: [
    {
      path,
      code: "invalid_payload",
      message,
    },
  ],
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
