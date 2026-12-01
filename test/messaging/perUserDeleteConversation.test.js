process.env.NODE_ENV = "test";
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const express = require("express");

const databasePath = path.join(
  os.tmpdir(),
  `per-user-delete-conv-${process.pid}-${Date.now()}.sqlite`
);
delete process.env.TURSO_DATABASE_URL;
delete process.env.LIBSQL_URL;
process.env.SQLITE_DB_PATH = databasePath;
process.env.ENCRYPTION_KEY =
  process.env.ENCRYPTION_KEY || "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const { db, ready, schema, sqlite } = require("../../server/db/client");
const sessionService = require("../../server/auth/sessionService");
const messagingRoutes = require("../../server/routes/messagingRoutes");

const userA = { id: "pud-user-a", studentId: "pud-stu-a", displayName: "Aarav", section: "10-A" };
const userB = { id: "pud-user-b", studentId: "pud-stu-b", displayName: "Riya", section: "10-A" };
const convId = "pud-dm-1";

let server = null;
let baseUrl = "";
let tokenA = "";
let tokenB = "";

async function call(route, { method = "GET", token, body } = {}) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json() };
}

test.before(async () => {
  await ready;
  const now = new Date().toISOString();
  await db
    .insert(schema.users)
    .values([
      { ...userA, role: "student", createdAt: now, updatedAt: now },
      { ...userB, role: "student", createdAt: now, updatedAt: now },
    ])
    .run();

  await db
    .insert(schema.conversations)
    .values({
      id: convId,
      type: "dm",
      lastMessagePreview: "Old message 2",
      lastMessageAt: "2026-12-01T10:01:00.000Z",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  await db
    .insert(schema.conversationParticipants)
    .values([
      { id: "pud-cp-a", conversationId: convId, userId: userA.id, createdAt: now },
      { id: "pud-cp-b", conversationId: convId, userId: userB.id, createdAt: now },
    ])
    .run();

  await db
    .insert(schema.messages)
    .values([
      {
        id: "old-1",
        conversationId: convId,
        senderId: userA.id,
        content: "Old message 1",
        createdAt: "2026-12-01T10:00:00.000Z",
      },
      {
        id: "old-2",
        conversationId: convId,
        senderId: userB.id,
        content: "Old message 2",
        createdAt: "2026-12-01T10:01:00.000Z",
      },
    ])
    .run();

  tokenA = await sessionService.createAppSession(userA.id, userA);
  tokenB = await sessionService.createAppSession(userB.id, userB);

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

test("deleting a DM clears it only for the caller, lets the peer continue, and resurfaces cleanly on reply", async () => {
  const delRes = await call(`/api/conversations/${convId}`, {
    method: "DELETE",
    token: tokenA,
  });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.json.success, true);

  // User A no longer sees the chat in their inbox.
  const inboxA1 = await call("/api/conversations", { token: tokenA });
  assert.equal(inboxA1.status, 200);
  assert.equal(inboxA1.json.conversations.some((c) => c.id === convId), false);

  // User B still sees the DM with User A's displayName and all previous messages.
  const inboxB = await call("/api/conversations", { token: tokenB });
  assert.equal(inboxB.status, 200);
  const convForB = inboxB.json.conversations.find((c) => c.id === convId);
  assert.ok(convForB);
  assert.equal(convForB.otherUser?.displayName, "Aarav");
  assert.equal(convForB.lastMessagePreview, "Old message 2");

  const msgsB = await call(`/api/conversations/${convId}/messages`, { token: tokenB });
  assert.equal(msgsB.status, 200);
  assert.deepEqual(
    msgsB.json.messages.map((m) => m.id),
    ["old-1", "old-2"]
  );

  // Ensure new message timestamp is strictly after User A's deletion cutoff.
  await new Promise((resolve) => setTimeout(resolve, 15));

  // User B replies, even quoting an old pre-deletion message.
  const sendRes = await call(`/api/conversations/${convId}/messages`, {
    method: "POST",
    token: tokenB,
    body: { content: "Fresh reply after delete", replyToId: "old-1" },
  });
  assert.equal(sendRes.status, 201);

  // Conversation pops back up in User A's inbox with unreadCount 1 and the fresh message preview.
  const inboxA2 = await call("/api/conversations", { token: tokenA });
  assert.equal(inboxA2.status, 200);
  const convForA = inboxA2.json.conversations.find((c) => c.id === convId);
  assert.ok(convForA);
  assert.equal(convForA.otherUser?.displayName, "Riya");
  assert.equal(convForA.lastMessagePreview, "Fresh reply after delete");
  assert.equal(convForA.unreadCount, 1);

  // User A sees ONLY the new message, with no old deleted messages and no leaked pre-clear reply quote.
  const msgsA = await call(`/api/conversations/${convId}/messages`, { token: tokenA });
  assert.equal(msgsA.status, 200);
  assert.equal(msgsA.json.messages.length, 1);
  assert.equal(msgsA.json.messages[0].content, "Fresh reply after delete");
  assert.equal(msgsA.json.messages[0].replyTo, null);

  // If User A deletes again and immediately re-opens via POST /conversations before User B sends,
  // it reappears without stale preview or old messages.
  await new Promise((resolve) => setTimeout(resolve, 15));
  const delAgain = await call(`/api/conversations/${convId}`, {
    method: "DELETE",
    token: tokenA,
  });
  assert.equal(delAgain.status, 200);

  const reopenRes = await call("/api/conversations", {
    method: "POST",
    token: tokenA,
    body: { participantId: userB.id },
  });
  assert.equal(reopenRes.status, 200);
  assert.equal(reopenRes.json.conversationId, convId);

  const inboxA3 = await call("/api/conversations", { token: tokenA });
  const reopenedConv = inboxA3.json.conversations.find((c) => c.id === convId);
  assert.ok(reopenedConv);
  assert.equal(reopenedConv.lastMessagePreview, null);
  assert.equal(reopenedConv.unreadCount, 0);

  const msgsAEmpty = await call(`/api/conversations/${convId}/messages`, { token: tokenA });
  assert.equal(msgsAEmpty.status, 200);
  assert.deepEqual(msgsAEmpty.json.messages, []);
});
