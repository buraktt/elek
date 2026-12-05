import test from "node:test";
import assert from "node:assert/strict";
import {
  isoTimestamp,
  likePattern,
  millisecondsFrom,
  readBool,
  readIso,
  readInt,
  readJsonArray,
  readText,
} from "../src/rows.ts";
import { mapUserDetail, mapUserListItem } from "../src/users.ts";
import {
  mapChoice,
  mapQuestionDetail,
  mapQuestionListItem,
  normalizeChoices,
  readModerationLabels,
} from "../src/questions.ts";
import { mapCategoryDetail } from "../src/categories.ts";
import { parseParticipants } from "../src/chats.ts";
import { clampPage, clampPageSize, pageOf, pageOffset } from "../src/pagination.ts";

const USER_ROW = {
  id: "2abc",
  name: "Ada",
  birthdate: Date.UTC(1990, 4, 17),
  is_active: 1,
  categories: '["sport","music"]',
  likes: 4,
  dislikes: 1,
  comments: 2,
  created_at: Date.UTC(2024, 0, 2, 3, 4, 5),
  updated_at: Date.UTC(2024, 0, 3, 3, 4, 5),
  profile_image: "https://cdn.example.com/a.png",
  is_profile_image_safe: 0,
  votes: 5,
  skips: 2,
};

test("column helpers convert SQLite values to JSON values", () => {
  assert.equal(readText({ value: "x" }, "value"), "x");
  assert.equal(readText({}, "value"), "");
  assert.equal(readBool({ flag: 1 }, "flag"), true);
  assert.equal(readBool({ flag: 0 }, "flag", true), false);
  assert.equal(readInt({ count: "7" }, "count"), 7);
  assert.equal(readInt({}, "count", 3), 3);
  assert.deepEqual(readJsonArray({ list: '["a"]' }, "list"), ["a"]);
  assert.deepEqual(readJsonArray({ list: "broken" }, "list"), []);
  assert.equal(isoTimestamp(0), "1970-01-01T00:00:00.000Z");
  assert.equal(isoTimestamp(null), undefined);
  assert.equal(readIso({ at: Date.UTC(2024, 5, 1) }, "at"), "2024-06-01T00:00:00.000Z");
  assert.equal(millisecondsFrom("2024-06-01T00:00:00.000Z"), Date.UTC(2024, 5, 1));
  assert.equal(millisecondsFrom(undefined), null);
  assert.equal(likePattern("50%_a"), "%50\\%\\_a%");
});

test("mapUserListItem keeps the SPA field names", () => {
  const item = mapUserListItem(USER_ROW, ["admin"]);
  assert.deepEqual(item, {
    _id: "2abc",
    name: "Ada",
    roles: ["admin"],
    isActive: true,
    createdAt: "2024-01-02T03:04:05.000Z",
    profileImage: "https://cdn.example.com/a.png",
  });
});

test("mapUserDetail maps counters and timestamps", () => {
  const detail = mapUserDetail(USER_ROW);
  assert.equal(detail._id, "2abc");
  assert.equal(detail.birthdate, "1990-05-17T00:00:00.000Z");
  assert.equal(detail.isProfileImageSafe, false);
  assert.deepEqual(detail.categories, ["sport", "music"]);
  assert.equal(detail.likes, 4);
  assert.equal(detail.votes, 5);
  assert.equal(detail.skips, 2);
  assert.equal(detail.createdAt, "2024-01-02T03:04:05.000Z");
});

const QUESTION_ROW = {
  id: "2q",
  text: "Coffee or tea?",
  category: "food",
  is_active: 0,
  votes: 5,
  skips: 1,
  likes: 2,
  dislikes: 0,
  created_at: Date.UTC(2024, 2, 1),
  created_by: "2abc",
  updated_at: Date.UTC(2024, 2, 2),
  approved_at: null,
  approved_by: null,
  target_label: "history",
  moderation_labels: '["redact","later"]',
};

const CHOICE_ROWS = [
  { id: "c1", question_id: "2q", text: "Coffee", votes: 3, label: null, position: 0 },
  { id: "c2", question_id: "2q", text: "Tea", votes: 2, label: "x", position: 1 },
];

test("mapQuestionListItem and mapQuestionDetail match the old shapes", () => {
  const item = mapQuestionListItem(QUESTION_ROW);
  assert.deepEqual(item, {
    _id: "2q",
    text: "Coffee or tea?",
    category: "food",
    isActive: false,
    votes: 5,
    createdAt: "2024-03-01T00:00:00.000Z",
    createdBy: "2abc",
  });

  const detail = mapQuestionDetail(
    QUESTION_ROW,
    CHOICE_ROWS.map((row) => mapChoice(row)),
  );
  assert.deepEqual(detail.choices, [
    { _id: "c1", text: "Coffee", votes: 3 },
    { _id: "c2", text: "Tea", votes: 2, label: "x" },
  ]);
  assert.equal(detail.updatedAt, "2024-03-02T00:00:00.000Z");
});

test("moderation labels and choices map from question columns", () => {
  assert.deepEqual(readModerationLabels(QUESTION_ROW), ["redact", "later"]);
  assert.deepEqual(readModerationLabels({ moderation_labels: null }), []);
  assert.deepEqual(readModerationLabels({ moderation_labels: "not json" }), []);
  assert.deepEqual(normalizeChoices([{ text: "no id" }, null, "skip"]), [{ _id: "", text: "no id", votes: 0 }]);
});

test("mapCategoryDetail converts counters and dates", () => {
  const detail = mapCategoryDetail({
    id: "food",
    label: "Food",
    questions: 3,
    votes: 9,
    skips: 1,
    created_by: "2abc",
    created_at: Date.UTC(2024, 3, 1),
    updated_at: Date.UTC(2024, 3, 2),
    is_active: 1,
  });
  assert.deepEqual(detail, {
    _id: "food",
    label: "Food",
    questions: 3,
    votes: 9,
    skips: 1,
    createdBy: "2abc",
    createdAt: "2024-04-01T00:00:00.000Z",
    isActive: true,
    updatedAt: "2024-04-02T00:00:00.000Z",
  });
});

test("parseParticipants reads chat participant JSON", () => {
  assert.deepEqual(
    parseParticipants([
      { userId: "u1", lastViewedAt: Date.UTC(2024, 0, 1) },
      { userId: "u2", lastViewedAt: "2024-01-01T00:00:00.000Z" },
      { lastViewedAt: 1 },
      "junk",
    ]),
    [
      { userId: "u1", lastViewedAt: "2024-01-01T00:00:00.000Z" },
      { userId: "u2", lastViewedAt: "2024-01-01T00:00:00.000Z" },
    ],
  );
});

test("pagination mirrors skip/limit with page defaults", () => {
  assert.equal(clampPage(0), 1);
  assert.equal(clampPage(Number.NaN), 1);
  assert.equal(clampPageSize(0), 20);
  assert.equal(clampPageSize(5000), 1000);
  assert.equal(pageOffset(2, 2), 2);

  const page = pageOf([3, 4], 5, 2, 2);
  assert.deepEqual(page.items, [3, 4]);
  assert.equal(page.total, 5);
  assert.equal(page.totalPages, 3);

  const empty = pageOf([], 0, 1, 20);
  assert.deepEqual(empty.items, []);
  assert.equal(empty.totalPages, 0);
});
