# Comment edit length implementation checklist

Source plan: [Issue #278](https://github.com/rendall/simple-comment/issues/278) and the approved plan and checklist in the implementation thread.

## Scope

Apply the existing posting length limit to comment edits and cover the change in backend tests and OpenAPI. Installation-owner configuration, changes to legacy records, and issue #403 are outside this scope.

## Implementation

- [x] C01 `[backend]` In `src/lib/MongodbService.ts`, reject changed text in `commentPUT` when `text.length > policy.maxCommentLengthChars` using `error413CommentTooLong`. Place the guard after authentication, comment lookup, author authorization, and unchanged-text handling, and before moderation or database writes. Validate with T01–T03.
  - Trace
    - “Apply the existing UTF-16 length check after authentication, author authorization, and unchanged-text handling, and before moderation or database writes.” (In Scope)
    - “Reuse the existing configured comment-length limit and error response.” (Plan approval)
- [x] C02 `[docs]` In `src/schema/simple-comment-openapi3.json`, document `413` for `PUT /comment/{commentId}` as a `text/plain` string response with the message `Comment too long`. Describe the limit as the same configured maximum used for creation, measured in UTF-16 code units. Validate with T04.
  - Depends on C01 for response parity.
  - Trace
    - “Document the plain-text `413` response in `src/schema/simple-comment-openapi3.json`.” (In Scope)

## Validation

- [x] T01 `[tests]` Add a case in `src/tests/backend/comment.moderation.test.ts` for an authorized changed edit exactly at `policy.maxCommentLengthChars`. Include a character that uses two UTF-16 code units. Assert `200` and verify the replacement in MongoDB.
  - Depends on C01.
  - Trace
    - “A changed edit at the limit succeeds and is saved.” (Acceptance Criteria)
- [x] T02 `[tests]` Add a case in `src/tests/backend/comment.moderation.test.ts` for an authorized changed edit one UTF-16 code unit over the configured limit. Assert `413` with the exact body `Comment too long` and compare the stored record before and after the request.
  - Depends on C01 for a passing run.
  - Trace
    - “An authorized changed edit one UTF-16 code unit over returns `413` with `Comment too long` and preserves the stored record.” (Acceptance Criteria)
- [x] T03 `[tests]` Exercise the existing non-author edit assertion in `src/tests/backend/comment.moderation.test.ts` with oversized replacement text and confirm it returns `403`. Run the full `comment.moderation` suite for the boundary cases and existing moderation and unchanged-text behavior.
  - Depends on C01, T01, and T02.
  - Trace
    - “An oversized request from a non-author still receives `403`.” (Acceptance Criteria)
    - “Preserve authorization, moderation and unchanged-text behavior.” (Plan approval)
- [x] T04 `[validation]` Run the backend `api` suite and confirm the OpenAPI PUT entry matches the observed `413`, `text/plain`, and `Comment too long` response. Record the test and contract results.
  - Depends on C02 and T02.
  - Trace
    - “Run the MongoDB-backed boundary and moderation tests and the backend API tests. Verify the OpenAPI PUT response matches the runtime status and content type.” (Validation Strategy)
- [x] T05 `[validation]` Run `yarn run ci:local` and record its result before submitting the implementation PR.
  - Depends on T03 and T04.
  - Evidence — Local CI passed on `667a040` with Node 22.22.0 and MongoDB 8.2.1. Lint, formatting, type checking, production builds, and all 1,391 tests passed.
  - Trace
    - “Run `yarn run ci:local` before submitting the implementation PR.” (Checklist approval)

## Behavior Slices

| Goal                                                                 | Items              | Type       |
| -------------------------------------------------------------------- | ------------------ | ---------- |
| Enforce the creation limit on edits and verify existing behavior.     | C01, T01, T02, T03 | Behavior   |
| Document the edit rejection and verify API parity.                    | C02, T04           | Mechanical |
| Run the local PR gate on the implementation.                          | T05                | Mechanical |
