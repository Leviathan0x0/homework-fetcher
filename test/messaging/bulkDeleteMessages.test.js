process.env.NODE_ENV = "test";
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const express = require("express");
const { eq } = require("drizzle-orm");

const databasePath = path.join(
  os.tmpdir(),
  `bulk-delete-messages-${process.pid}-${Date.now()}.sqlite`
);
delete process.env.TURSO_DATABASE_URL;
delete process.env.LIBSQL_URL;
process.env.SQLITE_DB_PATH = databasePath;
process.env.ENCRYPTION_KEY =
  process.env.ENCRYPTION_KEY || "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const { db, ready, schema, sqlite } = require("../../server/db/client");
const sessionService = require("../../server/auth/sessionService");
const messagingRoutes = require("../../server/routes/messagingRoutes");

const userA = { id: "bulk-user-a", studentId: "bulk-stu-a", section: "10-A" };
const userB = { id: "bulk-user-b", studentId: "bulk-stu-b", section: "10-A" };
const convId = "bulk-conv-1";

let server = null;
let baseUrl = "";
let tokenA = "";

async function postBulkDelete(body, token = tokenA) {
  const res = await fetch(`${baseUrl}/api/messages/bulk-delete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

test.before(async () => {
  await ready;
  const now = new Date().toISOString();
  await db
    .insert(schema.users)
    .values([
      { ...userA, displayName: "Student A", role: "student", createdAt: now, updatedAt: now },
      { ...userB, displayName: "Student B", role: "student", createdAt: now, updatedAt: now },
    ])
    .run();

  await db
    .insert(schema.conversations)
    .values({ id: convId, type: "dm", createdAt: now, updatedAt: now })
    .run();

  await db
    .insert(schema.conversationParticipants)
    .values([
      { id: "cp-a", conversationId: convId, userId: userA.id, createdAt: now },
      { id: "cp-b", conversationId: convId, userId: userB.id, createdAt: now },
    ])
    .run();

  tokenA = await sessionService.createAppSession(userA.id, userA);

  const app = express();
  app.use(express.json());
  app.use("/api", messagingRoutes);
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  try {
    sqlite?.close();
  } catch {}
  for (const suffix of ["", "-shm", "-wal"]) {
    fs.rmSync(`${databasePath}${suffix}`, { force: true });
  }
});

test("rejects empty or non-array messageIds payloads", async () => {
  const bad1 = await postBulkDelete({ messageIds: "m-1" });
  assert.equal(bad1.status, 400);

  const bad2 = await postBulkDelete({ messageIds: [] });
  assert.equal(bad2.status, 400);
});

test("refuses bulk delete when any selected message belongs to another user", async () => {
  const t1 = "2026-12-01T10:00:00.000Z";
  const t2 = "2026-12-01T10:01:00.000Z";
  await db
    .insert(schema.messages)
    .values([
      { id: "auth-a1", conversationId: convId, senderId: userA.id, content: "mine", createdAt: t1 },
      { id: "auth-b1", conversationId: convId, senderId: userB.id, content: "theirs", createdAt: t2 },
    ])
    .run();

  const res = await postBulkDelete({ messageIds: ["auth-a1", "auth-b1"] });
  assert.equal(res.status, 403);

  const remaining = await db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, convId))
    .all();
  assert.equal(remaining.length, 2);
});

test("deletes multiple authored messages, clears reply references, and updates conversation preview", async () => {
  const t3 = "2026-12-01T10:02:00.000Z";
  const t4 = "2026-12-01T10:03:00.000Z";
  const t5 = "2026-12-01T10:04:00.000Z";
  await db
    .insert(schema.messages)
    .values([
      { id: "del-a1", conversationId: convId, senderId: userA.id, content: "first", createdAt: t3 },
      {
        id: "keep-b1",
        conversationId: convId,
        senderId: userB.id,
        replyToId: "del-a1",
        content: "reply to first",
        createdAt: t4,
      },
      { id: "del-a2", conversationId: convId, senderId: userA.id, content: "latest", createdAt: t5 },
    ])
    .run();

  const res = await postBulkDelete({ messageIds: ["auth-a1", "del-a1", "del-a2", "del-a2"] });
  assert.equal(res.status, 200);
  assert.equal(res.json.success, true);
  assert.equal(res.json.deletedCount, 3);

  const remaining = await db
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.conversationId, convId))
    .all();
  assert.deepEqual(
    remaining.map((m) => m.id).sort(),
    ["auth-b1", "keep-b1"]
  );
  const keptReply = remaining.find((m) => m.id === "keep-b1");
  assert.equal(keptReply.replyToId, null);

  const conv = await db
    .select()
    .from(schema.conversations)
    .where(eq(schema.conversations.id, convId))
    .get();
  assert.equal(conv.lastMessagePreview, "reply to first");
});
