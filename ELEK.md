# elek

elek is a social question-and-answer app. A user picks the categories they care
about, answers short multiple-choice questions, and discovers people whose
answers are close to theirs. Answers can be discussed in comments, questions and
people can be followed, and two users whose answers are similar enough can open a
direct chat. The clients are iOS (`ios/`) and Android (`android/`); a back-office
SPA (`admin/`) moderates the question bank and reads the product data.

The API is one Cloudflare Worker (`workers/api/`). It reads and writes one shared
D1 data database per environment (`DATA_DB`) and keeps question vectors in
Cloudflare Vectorize. There is no MongoDB and no server outside Cloudflare.

## Where the pieces live

| Part | Path | What it is |
| --- | --- | --- |
| Product API | `workers/api/` | Mobile clients' HTTP API, TypeScript Worker |
| Admin API | `workers/admin-api/` | Back-office API, separate Worker on `admin.<zone>/api/*` |
| Admin UI | `admin/` | TanStack Start SPA, static assets Worker |
| iOS | `ios/` | SwiftUI app |
| Android | `android/` | Kotlin + Jetpack Compose app |
| Data schema | `migrations/d1/` | D1 schema files, applied in numeric order |
| Infrastructure | `infra/` | D1, Vectorize, DNS, Worker secrets (OpenTofu) |

The data layer, table conventions and ownership rules are documented in
`.agents/docs/api/d1-migration.md`; Cloudflare topology in
`.agents/docs/infrastructure.md`.

## Identifiers, time and storage conventions

- Every entity id is a **ksuid** (`core.ts ksuid`): 4-byte seconds plus 16 random
  bytes, base62, 27 characters. Ids sort by creation time, which is why many
  endpoints page with `id < before` instead of a separate cursor.
- Timestamps are stored as **unix milliseconds** in D1 and returned as RFC 3339
  ISO strings. Booleans are `0/1`. Arrays and maps are JSON text.
- The API never returns a database row directly. `rows.ts` maps snake_case
  columns to the camelCase JSON shapes the clients already used, including
  Mongo's `omitempty` behavior.
- A row owned by a user carries `user_id` (or `created_by` for content). Queries
  for a user's own data are scoped by that column.

## Accounts and authentication

### Identities

A user can have several **identities** (login methods). `identities` has one row
per `(provider, identity value)` pair; the providers are `google` and `apple`.
Sign in with Google or Apple is the only way in: there is no email/password login
and no registration route. Rows with provider `email` are legacy; they stay and
take part in the merge below, but cannot log in.

- `POST /user/loginWithGoogle` and `POST /user/loginWithApple` verify the OIDC ID
  token against the provider's JWKS, issuer and audience. The subject is the
  identity value. A first social login creates an active user with the token's
  name (Apple: the optional `fullName` body field, since Apple's ID token has no
  name) and the onboarding state `profile`; the identity keeps the token claims
  in `identities.data`. Apple's `authorizationCode` is exchanged for a refresh token
  (client secret: ES256 JWT from `APPLE_TEAM_ID`, `APPLE_KEY_ID`,
  `APPLE_PRIVATE_KEY`), stored as `identities.data.appleRefreshToken` and
  refreshed on every login; with those secrets unset the login still works and
  nothing is stored.
- **Account merge.** On the first login with a subject, a verified email in the
  ID token (`email_verified`; Apple always counts as verified) is compared,
  case-insensitively, with every identity: the `email` provider's value and
  `identities.data.email` of Google and Apple rows. On a match the new identity
  is attached to that user instead of creating one, so Google and Apple logins of
  the same person share one account, name, photo and onboarding state. An
  unverified or missing email never merges (it would let anybody claim another
  person's account). Apple's "hide my email" relay address only matches itself.

### Sessions

- Access tokens are RS256 JWTs with `sub = user id` and a five-minute lifetime;
  `JWT_PRIVATE_KEY`/`JWT_PUBLIC_KEY` are base64-encoded PEM pairs.
- Refresh tokens are 64 hex characters, valid for 30 days, stored only as their
  SHA-256. `POST /user/refreshAccessToken` rotates the row and returns
  `{accessToken, refreshToken}`. The Go API never expired or rotated them.
- A missing or invalid bearer token is `401`. Every route except the three auth
  endpoints and `GET /health` is protected.

### Onboarding state

`users.state` is the server-driven onboarding step:

| State | Meaning |
| --- | --- |
| `profile` | First social login; the profile step (name prefilled, optional photo) is next |
| `register` | Legacy email registration; name/birthdate are missing |
| `categories` | Name and birthdate are set; category selection is next |
| `communicationPreferences` | Categories are set; chat threshold and notification switches are next |
| `null` | Onboarding is complete |

`POST /user/completeProfile {name}` stores the trimmed name (1 to 60 characters,
else 400 `INVALID_NAME`) and clears `profile`; the photo goes through the profile
image endpoints below beforehand. In any other state it only renames and keeps the
state. Social users have no further onboarding steps.
`POST /user/updateInfo` sets name and birthdate and moves `register -> categories`.
The birthdate must be RFC 3339 and the user must be at least 18 (whole years,
computed from the day of the year). `POST /user/updateCategories` stores the
category ids and, when `isOnboarding` is true, moves to
`communicationPreferences`. `POST /user/updateCommunicationSettings` stores the
chat threshold and switches and, when `isOnboarding` is true, clears the state.
The clients route on this value, so changing a transition breaks onboarding.

### Profile image

`POST /user/uploadImage` inserts a pending `images` row and presigns an S3 PUT
(SigV4, 15 minutes). The client uploads directly to storage, then
`POST /user/finalizeUploadImage {imageId}` marks the row uploaded and points
`users.profile_image` at the object. The public URL is
`S3_PUBLIC_URL/<path>`.

An uploaded image is stored with `is_safe = 0` because the Go NSFW moderation
step has no Worker equivalent. Another user therefore never sees it; the owner
always sees their own image. `POST /user/removeProfileImage` clears the path and
the flag. `finalizeUploadImage` also generates the thumbnail inline: the Worker
reads the object, resizes it to 256px with the Cloudflare Images binding
(`IMAGES`) and writes `<name>_t.jpg` next to it (`images.thumbnail_path`). It is
best effort: without the binding the upload still succeeds, just with no
thumbnail. Images uploaded before this change have no thumbnail; the admin UI
falls back to the full image.

### Deleting an account

`DELETE /user/deleteAccount` first cleans up outside D1, then deletes the rows.
It deletes every bucket object under `user/<id>/` plus the paths recorded in the
`images` rows and the profile, and revokes the stored Apple refresh token at
Apple (`/auth/revoke`) so the app leaves the user's Sign in with Apple list
(App Store guideline 5.1.1(v)). A bucket or Apple failure answers 502 and keeps
the account, so the client can retry; an already revoked token counts as done. An
Apple account that never logged in since the exchange existed has no stored token:
its login stays listed until it logs in once more and deletes afterwards. Then it
deletes, in one D1 batch: the user's identities,
refresh tokens, device tokens, votes, reactions, comments, followings, blocks,
badges, images and feed items; followings where the user is the followed parent;
blocks where the user is the blocked side; and the user row. Chats, messages,
questions and comments by other people are kept, matching the Go
`deleteUserData` consumer. The access token stays valid until it expires (at most
five minutes). The Go endpoint answered 204 even for a missing user; the Worker
answers 404 when there is no row.

## Categories

A category is a shared catalog row, unique by `label`. It is **not** a
per-user record. The mobile API exposes:

- `GET /category/listCategories` — active categories, `{id, label}`.
- `POST /category/create` — creates one; the Go handler hardcoded
  `createdBy = "user_id"` and the Worker keeps that literal so stored rows do
  not change meaning.

The onboarding screen stores the selected category **ids** on `users.categories`.
Question selection only considers questions whose `questions.category` equals one
of those ids. Category counters (`questions`, `votes`, `skips`) exist in the
schema but nothing maintains them; do not use them as live totals.

## Questions

A question is a short text with an ordered list of choices:

- `questions`: text, category id, `is_active`, `created_by`, counters (`votes`,
  `skips`, `likes`, `dislikes`, `comments`), timestamps, `sentence`,
  `target_label`, `approved_at`/`approved_by`.
- `choices`: one row per choice (`text`, `votes`, `label`, `position`) in the
  separate `choices` table. Choices are read in `position` order; choice `votes`
  are moved with SQL increments.

`sentence` and `approved_at`/`approved_by` come from the question-generation
pipeline and are not exposed to the mobile clients. `target_label` is the
product targeting label described below.

### Where questions come from

There is no mobile endpoint to create a question, and the admin API has no
create-question endpoint either. The admin can edit an existing question's text,
category, active flag, counters and choices, and can delete it. New questions
enter through a seed/import script or direct database writes. This is why
`created_by` is often the same system account for the whole bank.

### The question picker

`GET /question/getNextQuestion` is the entry point for answering. It runs these
steps in order:

1. If the user holds an active `kurtlu` badge, answer
   `400 BADGE_NOT_SATISFIED` with `{"mustNotHave":["kurtlu"]}`.
2. Count the user's vote rows created in the last 24 hours. At 30 or more, a user
   without the active `origamici` moderator badge gets the same 400. The Go
   service read a Redis counter; D1 counts vote rows instead.
3. Read `users.categories` and `users.labels`. With no categories, answer
   `404 NO_MORE_QUESTIONS`.
4. Visit the categories in **random order**. For each category, take the oldest
   (lowest ksuid, hence oldest) active question that:
   - has that category,
   - matches the label rule: `target_label` is null/empty, or the user has that
     label,
   - has no vote row for this user.
5. The first question found is returned as `NextQuestion`: `{id, text, category,
   choices:[{id,text}]}`. Counters and user state are not included.

This is the Go algorithm: a random category, then the oldest unanswered question
inside it, falling back to the other categories. If no question remains, the
route answers 404.

The returned question is not reserved. Two users can be shown the same question;
the unique `(user_id, question_id)` vote row keeps their answers separate.

### Answering

`POST /vote/saveVote {questionId, choiceId}` writes one vote row per user and
question and moves counters. `choiceId` absent or empty means **skip**. The
transitions, taken from the Go implementation:

| Previous state | Request | Rows and counters |
| --- | --- | --- |
| no row | choice | insert vote; question `votes +1`; choice `votes +1` |
| no row | no choice | insert skip vote; question `skips +1` |
| skip | choice | update row; question `votes +1`, `skips -1`; choice `votes +1` |
| answer | different choice | update row; old choice `-1`, new choice `+1`; question `votes` unchanged |
| answer | same choice | no-op |
| answer | no choice | `500` "user cannot skip a question after voting for a choice" |

Changing an answer is allowed. The profile's `votes` is the number of the user's
vote rows with a choice; the admin user detail also exposes `skips`, the number
without. The Go API maintained those as counters on the user document; the
numbers are equivalent, so the Worker derives them.

The mobile clients' "skip" action currently asks for the next question without
calling `saveVote`, so it does not create a skip row. Skip rows exist for API
clients that explicitly vote with no choice.

After a vote, the Worker also:
- adds the selected choice's `label` to the user when the question's category is
  the literal string `label` (see “Labels”),
- past the 100th vote in the 24-hour window, gives a non-moderator `kurtlu` for
  24 hours.

A new or changed answer also writes a `vote` feed item; see “Feed”.

### Reading questions

- `GET /question/{id}` returns the answered question (`MyQuestion`): counters,
  choices with votes, creator name/image, and the caller's `choice`, `reaction`
  and `isFollowing`. The caller must have a vote **with a choice**, otherwise
  `403 NOT_VOTED`.
- `GET /question/{id}/forVote` returns the plain `NextQuestion` for the vote
  sheet, with no user state and no counters. A missing question is
  `404 QUESTION_NOT_FOUND`.
- `GET /question/getLastQuestion` reads the caller's newest vote row and returns
  that question as `MyQuestion`. No vote, or a skip as the newest vote, answers
  `null`.
- `GET /vote/getMyVotes` lists the caller's answers (choice present only),
  newest first, 10 per page. The question and choice text are resolved in one
  read. The Go pipeline dropped a vote whose question no longer existed; the
  Worker keeps the vote without the text.
- `GET /vote/{choiceId}/voters` lists the public projection of the voters
  (`{id, name, profileImage, age}`), 10 per page; `after` wins over `before`.

## Labels

“Label” is used for two unrelated concepts. Keeping them apart is a hard
requirement; an earlier import merged them and made every question invisible.

### Product labels: who gets a question

- A question may carry **one** `target_label`, a string hidden from the mobile
  JSON (`json:"-"` in the Go model, and not returned by any Worker route).
- A user carries a list of labels in `users.labels`, also not exposed by the
  mobile API.
- When picking the next question, a question with no target label (or the empty
  string) is eligible for everybody. A question with a target label is eligible
  only when that string is in the user's label list.
- A user earns a label by answering a question whose `questions.category` is
  exactly `"label"` (the literal string, not a category id) and whose selected
  choice has a non-empty `choices.label`. The label is appended to
  `users.labels` once; answering another choice with the same label is a no-op.
- This is the only automatic label-granting path. There is no endpoint to add,
  remove or list user labels. Operator data changes are the only other way.
- A `label` question is itself only shown to a user whose selected categories
  include the literal category `"label"`, because the picker filters by
  `users.categories`. The admin question editor can set a choice's `label` and a
  question's category, but its category picker offers category ids, so creating a
  literal `"label"` category requires a data/import operation.

### Moderation labels: the admin workflow

The admin “moderate transfer” screen tags a question with one or more workflow
labels: `later`, `delete`, `redact`, `enrich`, `rephrase`, `label`. It also
records who moderated it and when. These are stored in
`question_moderation.moderation_labels` and are completely unrelated to
`questions.target_label`.

A question is in the moderation queue while it has no moderation row marked
`transfer_moderated = 1`. The admin endpoints return the labels as
`moderationLabels`; the mobile API never does.

## Comments

A comment belongs to one parent and has a type:

- `type = "question"`, `parent = question id`
- `type = "comment"`, `parent = comment id`
- `type = "user"`, `parent = user id`

`POST /comment/create {type, parent, text}`:

- a comment on a question requires the author to have voted on that question
  with a choice; otherwise `500` "user has not voted on this question" (the Go
  behavior);
- the comment stores the author's id, the author's current display name/image,
  and the **choice the author had selected** at creation time. The clients use
  that to show which answer the comment belongs to;
- the parent's `comments` counter is incremented for a known type. A failed
  counter update is logged and the comment is still returned;
- the response is `201` with the comment.

`GET /comment/{type}/{parent}?before=&limit=` lists comments newest first, 20 by
default (the Go handler defaulted to 10, but both clients treat a short page as
the end of the list). `before` is a comment id. For `type=question` the caller
must have voted with a choice, otherwise `403 NOT_VOTED`.

No sanitizer runs on comment text: the Go `bluemonday` UGC policy has no
dependency-free Worker equivalent. The clients render plain text. There is no
edit or delete endpoint.

## Reactions

`POST /reaction/create {type, parent, reaction}` with `reaction` `like` or
`dislike`, and `type` one of `question`, `comment`, `user`. A user has at most
one reaction per parent:

- first reaction increments the matching counter on the parent;
- changing `like` ↔ `dislike` increments the new side and decrements the old;
- repeating the same reaction answers `201 null` and changes nothing.

`POST /reaction/remove/{reactionId}` deletes the row if the caller owns it and
decrements the counter; a foreign reaction is `403`, a missing one is `500`.
The response of create is `{parent, likes, dislikes}` with the parent's counters.

## Following

`POST /following/follow {type, parent}` creates one row, unique on
`(user, type, parent)`. Types are `user` and `question`. A second follow is
`500 FAILED_TO_FOLLOW`; the route also writes a `following` feed item. `POST /following/unfollow {parent}` deletes by user and parent and
ignores the type, as Go did.

`GET /following/user/list` and `GET /following/question/list` page 10 rows,
newest first, `after` walking forwards. A followed user is returned as
`{id, userId, name, profileImage, age}`; a followed question as
`{id, questionId, text}`. A parent that no longer exists is dropped, matching the
Go inner joins.

Following a user affects the feed and the `isFollowing` field of their profile.
Following a question makes its feed items visible to the follower.

## Feed

The feed is a precomputed activity stream, not a query over votes/comments at
read time. A `feed_items` row contains:

- `type`: `vote`, `comment`, `following` or `badge`;
- `entities`: ids whose followers should see the item. A vote lists
  `[questionId, voterId]`, a comment lists `[parentId, commentAuthorId]`, a
  following lists `[parentId, userId]`, a badge lists the user;
- `users`: user ids to display on the item;
- optional `question`, `choice`, `comment` references;
- `meta`: type-specific extras (`{badge}`, `{followerId}`);
- `created_at`.

`GET /feed/list` reads the caller's own id plus every id they follow, keeps the
items whose `entities` intersect that set, and pages 10 by item id. `after`
walks forwards, otherwise `before` walks backwards. For each item the Worker
resolves the users' public projections and a `data` block: the question text,
the choice text of a `vote` item, and the comment text of a `comment` item. A
reference that no longer resolves is omitted.

`GET /feed/count?after=<itemId>` counts the same entity set's items newer than
the cursor. It requires `after`.

**Feed production.** The Go API wrote these rows from an async consumer. The
Worker has no queue, so votes, question comments and follows write their item
inline (`publishFeedItem` in `data/feeds.ts`, best effort). Badge items are not
produced. The clients load the first page again when the feed screen appears
while the list is empty; an empty first page never stops later loads.

## Direct chats

A chat is one row with a JSON `participants` array (user id plus
`lastViewedAt`), timestamps, and a denormalized last message id/text. Messages
are separate rows with optional `reply_to`.

`POST /chat/create {with, message}`:

1. missing `with` or `message` is `400 invalid_request`; self-chat is `400`;
2. if either user blocked the other, `403 user_blocked`;
3. if a direct chat between the two already exists, append the message and
   return its id (no duplicate chat);
4. otherwise compute the pair's vote-similarity percentage. If it is below the
   recipient's `chatThreshold` (0–100), answer `403 user_blocked`. A threshold of
   0 lets anybody through; 100 requires a perfect answer match;
5. create the chat (creator's `lastViewedAt` set now), insert the first message,
   update the chat's last message and `updated_at`, and push to the recipient.

`GET /chats` pages 20 chats, most recently updated first. The cursor is compared
against chat **ids** (`id < before`) although the sort is by `updated_at`, the
same inconsistent Go contract; the iOS client currently sends the last chat's
`createdAt` as the cursor, so deep paging is unreliable.

`GET /chat/{id}` is visible only to participants, otherwise `404 not_found`.
`GET /chat/{id}/messages` pages 20 messages newest first, `before` is a message
id, and each message carries the one message it replies to. `POST
/chat/{id}/messages/create {content, replyTo}` appends a message, updates the
chat's last message, and pushes to the other participants. `POST /chat/{id}/view`
stamps the caller's `lastViewedAt`; a non-participant is not an error.

Chat messages are the only push notification the API sends. `notifyOnPublish`,
`notifyOnFollow` and `notifyOnReply` are stored preferences but nothing reads
them.

## People and similarity

There are two different similarity numbers.

### Vote similarity percentage

For two users, take the questions **both answered with a choice** and the share
where they picked the same choice, as a percentage. This is the number used:

- in `GET /user/{id}` as `similarity` (omitted when 0);
- by `POST /chat/create` against the recipient's `chatThreshold`;
- by `GET /user/{id}/similarity`, which returns
  `{}` for 0 and `{similarity: n}` otherwise.

A user's own profile is always `100`. The Go `/user/{id}/similarity` route read
the wrong path parameter and always answered `{}`; the Worker uses the id.

### Similar-people ranking

`GET /user/similar?limit=N` answers the users who gave the **same answers** as
the caller, most shared answers first, as public user projections. It is one SQL
query over `votes`: take the caller's 50 rarest answers (rarest = fewest voters of
the chosen choice, kept in `choices.votes`), join them against everybody who
answered the same way, keep the users with at least 3 shared answers, order by the
count (ties on user id) and cut at `limit`. The caller is excluded. A caller
without answers, or without 3 shared answers with anybody, gets `[]`; a user
whose row is gone is skipped.

Nothing is stored per user: a changed answer changes the ranking immediately.
The only cache is a 5-minute per-caller list of ids (Workers Cache API), so a
client can see a candidate that is a few minutes stale. The former Go version
ranked with stored vectors; the Worker tried hashed 1536-dimension vote vectors
and replaced them with this exact overlap, because hash slots collided and a
re-vote overwrote the previous value.

### Blocking

A block is one row `(user_id, blocked_user_id)`. It is one-directional in
storage but checked in both directions when creating a chat. Its effects:

- `GET /user/{id}` answers `404 USER_NOT_FOUND` when the caller blocked the
  target (the target's own view of the caller is not affected);
- `POST /chat/create` refuses when either side blocked the other;
- it does **not** filter the feed, comments, votes, followers or voter lists.

`POST /user/block` duplicates a block as `500` "user may be blocked before".
`POST /user/unblock` is idempotent. `GET /user/blocked_users` pages 10, newest
first, with the blocked users' public projections.

## Badges

A badge row is `{user_id, badge, meta, created_at, expires_at}`. `GET
/badge/{userID}` returns `{badge, meta?, expiresAt?}` (not the row id or user)
and `null` when there is none. A badge is **active** while `expires_at` is null
or in the future.

Two badge names are meaningful:

- `kurtlu` (“worm”): blocks `getNextQuestion` until it expires. The vote limit
  creates it for 24 hours after the 100th vote in a 24-hour window, unless the
  user holds `origamici`.
- `origamici` (“origami maker”): moderator badge. It bypasses the 30-vote
  question gate and prevents the vote limit from creating `kurtlu`.

There is no API to grant a badge. `origamici` must be inserted/seeded directly.
Expired rows are not deleted; readers compare `expiresAt` themselves. The Go
badge service also wrote a `badge` feed item; the Worker does not.

## Devices and push

`POST /device/register {deviceToken, device, platform}` upserts one row. The
lookup order is: the row already holding this token (it moves to the caller),
then the caller's row for this device (a reinstall refreshes the token), then an
insert. `POST /device/unregister {device}` deletes by caller and device; a device
that was never registered is not an error. `GET /device/list` returns the
caller's tokens, `null` when empty.

Push uses Firebase Cloud Messaging HTTP v1 with `FCM_SERVICE_ACCOUNT_JSON`. Only
chat messages are pushed: title = sender name, body = message content, data =
`{chatId, type: "chat_message", image}` where `image` is the sender's public URL
only when their image is flagged safe. A push failure or an invalid token never
fails the message, and invalid tokens are not removed (the Go consumer
unregistered them).

## Admin notes

The admin is a separate Worker and SPA. Admins live in the control database
(`admin_users`, `admin_sessions`), sign in with the `session` cookie, and can:

- search/read users and update name, birthdate, active flag, image-safety flag;
- list questions, edit text/category/active flag/choices, delete;
- moderate transfer: label a question and mark it moderated;
- find similar questions (Vectorize `elek-<env>-questions`, stored vector, score ≥ 0.7);
- read votes, chats, followings, device tokens, refresh tokens, identities;
- read three dashboard counts (active users, active questions, users created in
  the last week); failures answer zeros.

The admin cannot create questions. It can create/edit categories, which are
shared with the mobile API.

## Known gaps and deliberate differences from the Go API

| Area | Go API | Worker now |
| --- | --- | --- |
| Feed production | Queue consumer wrote `feed_items` on events | Votes, comments and follows write items inline; no badge items |
| Thumbnails / NSFW | Queue consumer resized and checked images | Thumbnails inline in `finalizeUploadImage` (Images binding); no moderation, uploaded images stay unsafe |
| Rate limiting / Sentry | Redis limiter, Sentry middleware | Missing; use a Cloudflare rule and Worker logs |
| Daily vote limit | Redis counter | Count of vote rows in the last 24h; repeated identical votes do not count |
| Comment default page | 10 | 20, because both clients treat 20 as the page size |
| `/user/{id}/similarity` | Path bug always answered `{}` | Uses the id and answers the real percentage |
| `/badge/{userID}` | Read the wrong path key, always `null` | Uses the id |
| Question moderation | Separate Mongo fields | `question_moderation` table; older imported rows repaired by migration 0002 |
| Account deletion | Async queue consumer, 204 even if missing | One transaction, 404 if missing |
| Password hashes | bcrypt | PBKDF2; legacy bcrypt users must reset |
| Apple login | Trusted the token payload, exchanged the code | Verifies the OIDC token, exchanges the code (needs the Apple key secrets) |

The database target of the former Go API was one Mongo database; the Worker uses
one shared D1 data database per environment.
