import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import {
  CHAT_LIMITS,
  canModerateGroup,
  canPostToChannel,
  canRemoveChatMessage,
  canViewChannel,
  canViewGroup,
  isValidSlug,
  membershipStatusForJoin,
  parseMembershipAction,
  slugify,
  validateChannelInput,
  validateChatMessage,
  validateGroupInput,
} from "../lib/community/groups-policy.ts";

const publicGroup = { category: "general", visibility: "public", joinPolicy: "open", archivedAt: null };
const privateGroup = { category: "general", visibility: "private", joinPolicy: "request", archivedAt: null };

test("slugify turns accents and spaces into a valid slug", () => {
  assert.equal(slugify("Nodo Real del Monte"), "nodo-real-del-monte");
  assert.equal(slugify("  Investigación & Ciencia  "), "investigacion-ciencia");
  assert.equal(isValidSlug("nodo-real", 3, 48), true);
  assert.equal(isValidSlug("ab", 3, 48), false);
  assert.equal(isValidSlug("Nodo-Real", 3, 48), false);
  assert.equal(isValidSlug("doble--guion", 3, 48), false);
});

test("validateGroupInput accepts a well-formed group and defaults safely", () => {
  const parsed = validateGroupInput({ name: "Nodo Real del Monte", description: "Grupo territorial", category: "community", visibility: "public", joinPolicy: "open" });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.value.slug, "nodo-real-del-monte");
  assert.equal(parsed.value.category, "community");

  const privateDefault = validateGroupInput({ name: "Sala privada", visibility: "private" });
  assert.equal(privateDefault.ok, true);
  assert.equal(privateDefault.value.joinPolicy, "request", "un grupo privado pide solicitud por defecto");

  const short = validateGroupInput({ name: "ab" });
  assert.equal(short.ok, false);
  const badSlug = validateGroupInput({ name: "Grupo válido", slug: "NO VÁLIDO" });
  assert.equal(badSlug.ok, false);
  const huge = validateGroupInput({ name: "Grupo válido", description: "x".repeat(CHAT_LIMITS.groupDescriptionMax + 1) });
  assert.equal(huge.ok, false);
  const notObject = validateGroupInput("grupo");
  assert.equal(notObject.ok, false);
});

test("validateChatMessage rejects empty, oversized and malformed messages", () => {
  assert.equal(validateChatMessage({ body: "Hola comunidad" }).ok, true);
  assert.equal(validateChatMessage({ body: "   " }).ok, false);
  assert.equal(validateChatMessage({ body: "x".repeat(CHAT_LIMITS.messageMax + 1) }).ok, false);
  assert.equal(validateChatMessage({ body: "Hola", replyToId: "no-es-uuid" }).ok, false);
  const withReply = validateChatMessage({ body: "Hola", replyToId: "123E4567-E89B-12D3-A456-426614174000" });
  assert.equal(withReply.ok, true);
  assert.equal(withReply.value.replyToId, "123e4567-e89b-12d3-a456-426614174000");
});

test("validateChannelInput normalizes names and rejects bad slugs", () => {
  const ok = validateChannelInput({ name: "Sala de estudio" });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.slug, "sala-de-estudio");
  assert.equal(validateChannelInput({ name: "" }).ok, false);
  assert.equal(validateChannelInput({ name: "Sala", slug: "a" }).ok, false, "slug de 1 carácter no cumple el mínimo de canal");
});

test("membership and visibility rules respect private groups and pending states", () => {
  assert.equal(canViewGroup(publicGroup, null), true);
  assert.equal(canViewGroup(privateGroup, null), false);
  assert.equal(canViewGroup(privateGroup, { role: "member", status: "pending" }), false);
  assert.equal(canViewGroup(privateGroup, { role: "member", status: "active" }), true);

  assert.equal(membershipStatusForJoin(publicGroup), "active");
  assert.equal(membershipStatusForJoin(privateGroup), "pending");

  assert.equal(canModerateGroup({ role: "owner", status: "active" }), true);
  assert.equal(canModerateGroup({ role: "moderator", status: "active" }), true);
  assert.equal(canModerateGroup({ role: "member", status: "active" }), false);
  assert.equal(canModerateGroup({ role: "owner", status: "pending" }), false);
  assert.equal(canModerateGroup(null), false);
});

test("chat permissions require session and active membership for group channels", () => {
  assert.equal(canPostToChannel({ group: null }, null, false), false, "anónimo no escribe ni en la plaza");
  assert.equal(canPostToChannel({ group: null }, null, true), true, "una cuenta con sesión escribe en la plaza");
  assert.equal(canPostToChannel({ group: publicGroup }, null, true), false, "grupo público sin membresía no permite escribir");
  assert.equal(canPostToChannel({ group: publicGroup }, { role: "member", status: "pending" }, true), false);
  assert.equal(canPostToChannel({ group: publicGroup }, { role: "member", status: "active" }, true), true);
  assert.equal(canPostToChannel({ group: { ...publicGroup, archivedAt: "2026-12-01T00:00:00.000Z" } }, { role: "owner", status: "active" }, true), false);

  assert.equal(canViewChannel({ group: privateGroup }, null), false);
  assert.equal(canViewChannel({ group: privateGroup }, { role: "member", status: "active" }), true);
  assert.equal(canViewChannel({ group: null }, null), true);

  assert.equal(canRemoveChatMessage({ userId: "u1", role: "member" }, { authorId: "u1" }, null), true);
  assert.equal(canRemoveChatMessage({ userId: "u2", role: "member" }, { authorId: "u1" }, null), false);
  assert.equal(canRemoveChatMessage({ userId: "u2", role: "editor" }, { authorId: "u1" }, null), true);
  assert.equal(canRemoveChatMessage({ userId: "u2", role: "member" }, { authorId: "u1" }, { role: "owner", status: "active" }), true);
});

test("parseMembershipAction only accepts the four declared actions", () => {
  assert.equal(parseMembershipAction({ action: "join" }), "join");
  assert.equal(parseMembershipAction({ action: "approve" }), "approve");
  assert.equal(parseMembershipAction({ action: "kick" }), null);
  assert.equal(parseMembershipAction(null), null);
});

test("groups and chats are wired end to end in schema, routes, pages and components", () => {
  const root = resolve(process.cwd());
  const migration = readFileSync(resolve(root, "migrations/0067_community_groups_chats.sql"), "utf8");
  for (const table of ["community_groups", "community_group_members", "community_chat_channels", "community_chat_messages"]) {
    assert.match(migration, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table}`), table);
  }
  for (const path of [
    "lib/community/groups-policy.ts",
    "lib/community/groups.ts",
    "lib/community/chats.ts",
    "app/api/community/groups/route.ts",
    "app/api/community/groups/[id]/route.ts",
    "app/api/community/groups/[id]/membership/route.ts",
    "app/api/community/chats/route.ts",
    "app/api/community/chats/[id]/messages/route.ts",
    "app/api/community/chats/[id]/messages/[messageId]/route.ts",
    "app/comunidad/grupos/page.tsx",
    "app/comunidad/chats/page.tsx",
    "components/community/groups-board.tsx",
    "components/community/chat-room.tsx",
  ]) {
    assert.ok(existsSync(resolve(root, path)), `falta ${path}`);
  }
});

test("HCU community sector is wired from algorithms to page and API", () => {
  const root = resolve(process.cwd());
  const page = readFileSync(resolve(root, "app/hcu/page.tsx"), "utf8");
  const experience = readFileSync(resolve(root, "components/hcu/hcu-experience.tsx"), "utf8");
  const component = readFileSync(resolve(root, "components/hcu/hcu-community-sector.tsx"), "utf8");
  assert.match(page, /getCommunitySectorReport/);
  assert.match(page, /communityReport=\{communityReport\}/);
  assert.match(experience, /HcuCommunitySector/);
  assert.match(component, /\/api\/v1\/hcu\/community/);
  assert.ok(existsSync(resolve(root, "app/api/v1/hcu/community/route.ts")));
  assert.ok(existsSync(resolve(root, "lib/hcu/community-queries.ts")));
});
