# Comment deletion fixture checklist

Source plan: [Issue #403](https://github.com/rendall/simple-comment/issues/403) and the approved plan and checklist in the implementation thread.

- [ ] C01 `[tests]` Move the author deletion success case in `src/tests/backend/MongodbService.test.ts` into the existing `comment soft deletion` group. Call `commentDELETE(target.id, author.id)` with its per-test fixtures and assert `202`. Validate with T01 and T02.
  - Trace
    - “Reuse its per-test author and comment, and keep the `202` assertion for an author deletion without a reason.” (In Scope)
- [ ] T01 `[validation]` Repeat the controlled reproduction in a disposable checkout. Have the admin delete the shared comment that previously triggered the collision, then confirm the author deletes its own live fixture and receives `202`. Record the target IDs, stored state, and response bodies.
  - Depends on C01.
  - Trace
    - “Repeat the controlled collision check with the isolated fixture.” (Validation Strategy)
    - “Preserve the distinction between the demonstrated failure mechanism and the unconfirmed cause of the original failure.” (Plan approval)
- [ ] T02 `[validation]` Run `yarn test:backend --runInBand MongodbService.test.ts` and verify the full suite passes, including the admin and soft-deletion cases.
  - Depends on C01.
  - Trace
    - “Existing admin and soft-deletion coverage continues to pass.” (Acceptance Criteria)
- [ ] T03 `[validation]` Run `yarn run ci:local` and record the result before submitting the implementation PR.
  - Depends on T01 and T02.
  - Trace
    - “Run `yarn run ci:local` before submitting a PR.” (Validation Strategy)

## Behavior Slices

| Goal                                                    | Items         | Type       |
| ------------------------------------------------------- | ------------- | ---------- |
| Verify author deletion against an isolated fixture.    | C01, T01, T02 | Behavior   |
| Validate PR readiness.                                  | T03           | Mechanical |
