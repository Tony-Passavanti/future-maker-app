import { randomUUID } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { cleanupChild, seedChild, type SeededChild } from "@/lib/test/seed";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { logV1GameSave, logV1ManualOperation, logV1PlayEvent } from "./logging";

const admin = createAdminClient();

describe("V1 game engine logging", () => {
  let seeded: SeededChild;
  let projectId: string;
  let sessionId: string;

  beforeEach(async () => {
    seeded = await seedChild(admin);

    const { data: project, error: projectError } = await admin
      .from("projects")
      .insert({
        pseudonym_id: seeded.pseudonymId,
        name: "Logging Test Adventure",
        genre: "top_down",
        template_id: "new-engine-v1",
      })
      .select("id")
      .single();
    if (projectError || !project) {
      throw new Error(`insert project failed: ${projectError?.message}`);
    }
    projectId = project.id;

    const { data: session, error: sessionError } = await admin
      .from("sessions")
      .insert({
        pseudonym_id: seeded.pseudonymId,
        project_id: projectId,
      })
      .select("id")
      .single();
    if (sessionError || !session) {
      throw new Error(`insert session failed: ${sessionError?.message}`);
    }
    sessionId = session.id;
  });

  afterEach(async () => {
    await admin.from("sessions").delete().eq("id", sessionId);
    await admin.from("projects").delete().eq("id", projectId);
    await cleanupChild(admin, seeded);
  });

  it("logs a V1 game save with project and session context", async () => {
    const gameDocumentId = randomUUID();

    const result = await logV1GameSave(admin, {
      childProfileId: seeded.childProfileId,
      projectId,
      sessionId,
      gameDocumentId,
      version: 3,
    });

    const { data: event, error } = await admin
      .from("events")
      .select("event_id, event_type, session_id, payload")
      .eq("event_id", result.eventId)
      .single();

    expect(error).toBeNull();
    expect(event).toMatchObject({
      event_id: result.eventId,
      event_type: "v1_game_saved",
      session_id: sessionId,
      payload: {
        project_id: projectId,
        game_document_id: gameDocumentId,
        version: 3,
        engine: "new-engine-v1",
      },
    });
  });

  it("summarizes manual rename operations without storing raw text", async () => {
    const result = await logV1ManualOperation(admin, {
      childProfileId: seeded.childProfileId,
      projectId,
      sessionId,
      operation: {
        type: "renameEntity",
        entityId: "player",
        name: "My Secret Player Name",
      },
    });

    const { data: event, error } = await admin
      .from("events")
      .select("event_type, payload")
      .eq("event_id", result.eventId)
      .single();

    expect(error).toBeNull();
    expect(event?.event_type).toBe("v1_manual_operation");
    expect(event?.payload).toMatchObject({
      project_id: projectId,
      operation_type: "renameEntity",
      operation: {
        entity_id: "player",
        text_length: 21,
      },
      engine: "new-engine-v1",
    });
    expect(JSON.stringify(event?.payload)).not.toContain(
      "My Secret Player Name",
    );
  });

  it("logs play-ended arcade outcomes without storing raw prompt-like text", async () => {
    const outcomeWithRawPrompt = {
      templateId: "pixi-catch-avoid-arcade",
      completed: true,
      retryCount: 2,
      finalScore: 42,
      livesRemaining: 1,
      elapsedMs: 12345,
      activePrompt: "Do not store this raw play prompt",
    };

    const result = await logV1PlayEvent(admin, {
      childProfileId: seeded.childProfileId,
      projectId,
      sessionId,
      eventType: "v1_play_ended",
      outcome: outcomeWithRawPrompt,
    });

    const { data: event, error } = await admin
      .from("events")
      .select("event_type, session_id, payload")
      .eq("event_id", result.eventId)
      .single();

    expect(error).toBeNull();
    expect(event).toMatchObject({
      event_type: "v1_play_ended",
      session_id: sessionId,
      payload: {
        project_id: projectId,
        engine: "new-engine-v1",
        play_outcome: {
          template_id: "pixi-catch-avoid-arcade",
          completed: true,
          retry_count: 2,
          final_score: 42,
          lives_remaining: 1,
          elapsed_ms: 12345,
        },
      },
    });
    expect(JSON.stringify(event?.payload)).not.toContain(
      "raw play prompt",
    );
  });
});
