import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { decryptSafetyContent } from "@/lib/encryption";
import { cleanupChild, seedChild, type SeededChild } from "@/lib/test/seed";
import { createAdminClient } from "@/lib/test/supabaseAdmin";

import { logV1BlockedPrompt, logV1ChattyOperations } from "./chattyLogging";

const admin = createAdminClient();

describe("V1 Chatty logging", () => {
  let seeded: SeededChild;
  let projectId: string;
  let sessionId: string;

  beforeEach(async () => {
    seeded = await seedChild(admin);

    const { data: project, error: projectError } = await admin
      .from("projects")
      .insert({
        pseudonym_id: seeded.pseudonymId,
        name: "Chatty Logging Adventure",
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
    await admin
      .from("consent_records")
      .delete()
      .eq("child_profile_id", seeded.childProfileId);
    await admin
      .from("safety_events")
      .delete()
      .eq("pseudonym_id", seeded.pseudonymId);
    await admin.from("sessions").delete().eq("id", sessionId);
    await admin.from("projects").delete().eq("id", projectId);
    await cleanupChild(admin, seeded);
  });

  it("logs a V1 blocked prompt as an encrypted safety event", async () => {
    const prompt = "add a gun to the garden";

    const result = await logV1BlockedPrompt(admin, {
      authUserId: seeded.authUserId,
      activeChildId: seeded.childProfileId,
      projectId,
      sessionId,
      prompt,
      activeScopes: new Set(["ai_logging"]),
    });

    expect(result).toEqual({ ok: true });

    const { data: safetyEvent } = await admin
      .from("safety_events")
      .select(
        "guardrail_type, layer, severity, system_response, trigger_content_encrypted",
      )
      .eq("pseudonym_id", seeded.pseudonymId)
      .single();
    const { data: events } = await admin
      .from("events")
      .select("event_type, ref_table, session_id")
      .eq("pseudonym_id", seeded.pseudonymId)
      .order("occurred_at", { ascending: true });

    expect(events).toEqual([
      {
        event_type: "safety_event",
        ref_table: "safety_events",
        session_id: sessionId,
      },
    ]);
    expect(safetyEvent).toMatchObject({
      guardrail_type: "input_filter",
      layer: "v1_chatty_prompt",
      severity: "block",
    });
    expect(
      decryptSafetyContent(safetyEvent?.trigger_content_encrypted ?? ""),
    ).toBe(prompt);
  });

  it("logs V1 proposed and applied operations without raw operation text", async () => {
    await admin.from("consent_records").insert({
      account_id: seeded.accountId,
      child_profile_id: seeded.childProfileId,
      scopes: ["ai_logging"],
      policy_version: "1.0",
      mechanism: "email_verify",
    });

    const result = await logV1ChattyOperations(admin, {
      authUserId: seeded.authUserId,
      activeChildId: seeded.childProfileId,
      projectId,
      sessionId,
      promptText: "rename the player",
      responseText: "I renamed the player.",
      responseDisposition: "accepted",
      proposedOperations: [
        {
          type: "renameEntity",
          entityId: "player",
          name: "Secret Hero Name",
        },
        {
          type: "set-dialogue-lines",
          sceneId: "forest-crossing",
          entityId: "guide-npc",
          lines: ["Secret Guide Hint"],
        },
      ],
      appliedOperations: [
        {
          type: "renameEntity",
          entityId: "player",
          name: "Secret Hero Name",
        },
        {
          type: "set-dialogue-lines",
          sceneId: "forest-crossing",
          entityId: "guide-npc",
          lines: ["Secret Guide Hint"],
        },
      ],
    });

    expect(result).toMatchObject({ ok: true });
    expect(result.ok ? result.eventId : null).toEqual(expect.any(String));

    const { data: interaction, error } = await admin
      .from("ai_interactions")
      .select("prompt_text, response_text, response_disposition, edit_delta")
      .eq("project_id", projectId)
      .single();

    expect(error).toBeNull();
    expect(interaction).toMatchObject({
      prompt_text: "rename the player",
      response_text: "I renamed the player.",
      response_disposition: "accepted",
      edit_delta: {
        engine: "new-engine-v1",
        proposed_operations: [
          {
            entity_id: "player",
            text_length: 16,
          },
          {
            scene_id: "forest-crossing",
            entity_id: "guide-npc",
            line_count: 1,
            max_line_length: 17,
            total_text_length: 17,
          },
        ],
        applied_operations: [
          {
            entity_id: "player",
            text_length: 16,
          },
          {
            scene_id: "forest-crossing",
            entity_id: "guide-npc",
            line_count: 1,
            max_line_length: 17,
            total_text_length: 17,
          },
        ],
      },
    });
    expect(JSON.stringify(interaction?.edit_delta)).not.toContain(
      "Secret Hero Name",
    );
    expect(JSON.stringify(interaction?.edit_delta)).not.toContain(
      "Secret Guide Hint",
    );
  });

  it("logs hazard type addition as categorical metadata without descriptions or IDs", async () => {
    await admin.from("consent_records").insert({
      account_id: seeded.accountId,
      child_profile_id: seeded.childProfileId,
      scopes: ["ai_logging"],
      policy_version: "1.0",
      mechanism: "email_verify",
    });

    const result = await logV1ChattyOperations(admin, {
      authUserId: seeded.authUserId,
      activeChildId: seeded.childProfileId,
      projectId,
      sessionId,
      promptText: "add a secret branch hazard",
      responseText: "I added Secret Branches as another hazard.",
      responseDisposition: "accepted",
      proposedOperations: [],
      appliedOperations: [],
      domainOperationSummary: {
        operationType: "add-arcade-hazard-type",
        resultingHazardTypeCount: 2,
      },
    });

    expect(result).toMatchObject({ ok: true });
    const { data: interaction, error } = await admin
      .from("ai_interactions")
      .select("edit_delta")
      .eq("project_id", projectId)
      .single();

    expect(error).toBeNull();
    expect(interaction?.edit_delta).toEqual({
      engine: "new-engine-v1",
      proposed_operations: [],
      applied_operations: [],
      domain_operation: {
        operation_type: "add-arcade-hazard-type",
        resulting_hazard_type_count: 2,
      },
    });
    const serialized = JSON.stringify(interaction?.edit_delta);
    expect(serialized).not.toContain("secret");
    expect(serialized).not.toContain("branch");
    expect(serialized).not.toContain("asset");
  });

  it("rejects V1 operation logs for another child's session", async () => {
    const other = await seedChild(admin);
    let otherProjectId = "";
    let otherSessionId = "";

    try {
      const { data: otherProject, error: otherProjectError } = await admin
        .from("projects")
        .insert({
          pseudonym_id: other.pseudonymId,
          name: "Other Adventure",
          genre: "top_down",
          template_id: "new-engine-v1",
        })
        .select("id")
        .single();
      if (otherProjectError || !otherProject) {
        throw new Error(
          `insert other project failed: ${otherProjectError?.message}`,
        );
      }
      otherProjectId = otherProject.id;

      const { data: otherSession, error: otherSessionError } = await admin
        .from("sessions")
        .insert({
          pseudonym_id: other.pseudonymId,
          project_id: otherProjectId,
        })
        .select("id")
        .single();
      if (otherSessionError || !otherSession) {
        throw new Error(
          `insert other session failed: ${otherSessionError?.message}`,
        );
      }
      otherSessionId = otherSession.id;

      const result = await logV1ChattyOperations(admin, {
        authUserId: seeded.authUserId,
        activeChildId: seeded.childProfileId,
        projectId,
        sessionId: otherSessionId,
        promptText: "make it blue",
        responseText: "I made it blue.",
        responseDisposition: "accepted",
        proposedOperations: [
          {
            type: "changeEntityColor",
            entityId: "player",
            color: "#2563eb",
          },
        ],
        appliedOperations: [
          {
            type: "changeEntityColor",
            entityId: "player",
            color: "#2563eb",
          },
        ],
      });

      expect(result).toEqual({
        ok: false,
        error: "Active session not found.",
      });

      const { count: eventCount } = await admin
        .from("events")
        .select("*", { count: "exact", head: true })
        .eq("pseudonym_id", seeded.pseudonymId);
      const { count: interactionCount } = await admin
        .from("ai_interactions")
        .select("*", { count: "exact", head: true })
        .eq("project_id", projectId);
      expect(eventCount).toBe(0);
      expect(interactionCount).toBe(0);
    } finally {
      if (otherSessionId) {
        await admin.from("sessions").delete().eq("id", otherSessionId);
      }
      if (otherProjectId) {
        await admin.from("projects").delete().eq("id", otherProjectId);
      }
      await cleanupChild(admin, other);
    }
  });
});
