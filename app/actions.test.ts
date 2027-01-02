import { beforeEach, expect, it, vi } from "vitest";

const { store, session, redirect, revalidatePath } = vi.hoisted(() => ({
  store: { save: vi.fn(async () => ({ slug: "jane-abc123" })), removeAccount: vi.fn(), setShared: vi.fn() },
  session: { userId: "jane-id" as string | null },
  redirect: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ getUserId: async () => session.userId }));
vi.mock("@/lib/profile-store", () => ({ profileStore: store }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ redirect }));

import { createProfile, deleteAccount, setSharing } from "./actions";

beforeEach(() => {
  vi.clearAllMocks();
  session.userId = "jane-id";
});

function form(name: string, email: string, skills = ["React"], position = "") {
  const data = new FormData();
  data.set("name", name);
  data.set("position", position);
  data.set("email", email);
  for (const skill of skills) data.append("skills", skill);
  return data;
}

it("rejects invalid input without saving", async () => {
  expect((await createProfile("jane-id", {}, form("", "bad"))).error).toBeTruthy();
  expect(store.save).not.toHaveBeenCalled();
});

it("saves and redirects to the profile", async () => {
  await createProfile("jane-id", {}, form("Jane", "jane@example.com"));
  expect(store.save).toHaveBeenCalledWith("jane-id", {
    name: "Jane",
    position: "",
    email: "jane@example.com",
    skills: ["React"],
  });
  expect(revalidatePath).toHaveBeenCalledWith("/");
  expect(redirect).toHaveBeenCalledWith("/u/jane-abc123");
});

it("rejects a skill that is not in the dictionary", async () => {
  expect((await createProfile("jane-id", {}, form("Jane", "jane@example.com", ["<script>"]))).error).toBeTruthy();
  expect(store.save).not.toHaveBeenCalled();
});

it("saves a profile with no skills", async () => {
  await createProfile("jane-id", {}, form("Jane", "jane@example.com", []));
  expect(store.save).toHaveBeenCalledWith("jane-id", {
    name: "Jane",
    position: "",
    email: "jane@example.com",
    skills: [],
  });
});

it("asks to sign in again when the session has ended", async () => {
  session.userId = null;
  expect(await createProfile("jane-id", {}, form("Jane", "jane@example.com"))).toEqual({
    error: "หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่ในแท็บอื่น แล้วกดสร้างอีกครั้ง",
  });
  expect(store.save).not.toHaveBeenCalled();
});

it("takes the owner from the session, not from the form", async () => {
  const data = form("Jane", "jane@example.com");
  data.set("ownerId", "someone-else");
  await createProfile("jane-id", {}, data);
  expect(store.save).toHaveBeenCalledWith("jane-id", expect.not.objectContaining({ ownerId: expect.anything() }));
});

it("deletes the signed-in account", async () => {
  await deleteAccount("jane-id");
  expect(store.removeAccount).toHaveBeenCalledWith("jane-id");
  expect(redirect).toHaveBeenCalledWith("/");
});

it("does not claim to know whether the account still exists when the session has ended", async () => {
  session.userId = null;
  expect((await deleteAccount("jane-id")).error).toContain("อาจถูกลบไปแล้ว");
  expect(store.removeAccount).not.toHaveBeenCalled();
  expect(redirect).not.toHaveBeenCalled();
});

it("rejects an email that is too long for the database", async () => {
  const email = `${"a".repeat(60)}@${"b".repeat(60)}.${"c".repeat(60)}.${"d".repeat(60)}.${"e".repeat(20)}.com`;
  expect((await createProfile("jane-id", {}, form("Jane", email))).error).toBe("อีเมลยาวเกิน 254 ตัวอักษร");
  expect(store.save).not.toHaveBeenCalled();
});

it("drops control characters from the name", async () => {
  await createProfile("jane-id", {}, form("Ja\u0000ne", "jane@example.com"));
  expect(store.save).toHaveBeenCalledWith("jane-id", expect.objectContaining({ name: "Jane" }));
});

it.each(["\u200b", "\u0000", " - "])("asks for a name that people can read, not %j", async (name) => {
  expect((await createProfile("jane-id", {}, form(name, "jane@example.com"))).error).toBe("กรุณากรอกชื่อ");
  expect(store.save).not.toHaveBeenCalled();
});

// Someone can switch accounts in another tab while this page still shows the first one.
it("does not save or delete when another account has signed in since the page was opened", async () => {
  session.userId = "somchai-id";
  expect((await createProfile("jane-id", {}, form("Jane", "jane@example.com"))).error).toContain("บัญชีอื่น");
  expect((await deleteAccount("jane-id")).error).toContain("บัญชีอื่น");
  expect(store.save).not.toHaveBeenCalled();
  expect(store.removeAccount).not.toHaveBeenCalled();
  expect(redirect).not.toHaveBeenCalled();
});

it("does not need a position", async () => {
  const data = form("Jane", "jane@example.com");
  data.delete("position");
  await createProfile("jane-id", {}, data);
  expect(store.save).toHaveBeenCalledWith("jane-id", expect.objectContaining({ position: "" }));
});

it("saves the position without control characters, and refuses one that is too long", async () => {
  await createProfile("jane-id", {}, form("Jane", "jane@example.com", [], " Develo\u0000per "));
  expect(store.save).toHaveBeenCalledWith("jane-id", expect.objectContaining({ position: "Developer" }));

  const tooLong = form("Jane", "jane@example.com", [], "a".repeat(81));
  expect((await createProfile("jane-id", {}, tooLong)).error).toBe("ตำแหน่งงานยาวเกิน 80 ตัวอักษร");
  expect(store.save).toHaveBeenCalledTimes(1);
});

it.each([true, false])("sets sharing of the signed-in account to %j", async (shared) => {
  expect(await setSharing("jane-id", shared)).toEqual({});
  expect(store.setShared).toHaveBeenCalledWith("jane-id", shared);
  expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
});

it("does not change sharing without a session, for another account, or to something that is not a boolean", async () => {
  expect((await setSharing("jane-id", "true" as never)).error).toBeTruthy();
  session.userId = "somchai-id";
  expect((await setSharing("jane-id", true)).error).toContain("บัญชีอื่น");
  session.userId = null;
  expect((await setSharing("jane-id", true)).error).toContain("เข้าสู่ระบบใหม่ที่หน้าแรกในแท็บอื่น");
  expect(store.setShared).not.toHaveBeenCalled();
});
