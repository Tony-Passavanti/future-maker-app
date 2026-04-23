import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { logEvent } from "./logEvent";
import { cleanupChild, seedChild, type SeededChild } from "./test/seed";
import { createAdminClient } from "./test/supabaseAdmin";

const admin = createAdminClient();

describe("logEvent (Slice C1 — basic insert)", () => {
  let seeded: SeededChild;

  beforeEach(async () => {
    seeded = await seedChild(admin);
  });

  afterEach(async () => {
    await cleanupChild(admin, seeded);
  });

  it("inserts one events row with pseudonym_id resolved from child_profile_id", async () => {
    const { eventId } = await logEvent(admin, {
      childProfileId: seeded.childProfileId,
      eventType: "session_started",
      payload: { source: "test" },
    });

    const { data, error } = await admin
      .from("events")
      .select("event_id, event_type, pseudonym_id, user_age_bracket, payload")
      .eq("event_id", eventId)
      .single();

    expect(error).toBeNull();
    expect(data).toMatchObject({
      event_id: eventId,
      event_type: "session_started",
      pseudonym_id: seeded.pseudonymId,
      user_age_bracket: seeded.ageBracket,
      payload: { source: "test" },
    });
  });
});
