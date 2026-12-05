import { MongodbService } from "../../lib/MongodbService"
import type {
  NameReview,
  SelfProfile,
  User,
} from "../../lib/simple-comment-types"
import { Privilege } from "../../lib/simple-comment-types"

jest.mock("../../lib/moderation-terms", () => ({
  ...jest.requireActual("../../lib/moderation-terms"),
  readModerationTerms: () => ["papercrane"],
}))

declare const global: { __MONGO_URI__: string; __MONGO_DB_NAME__: string }

const service = new MongodbService(
  global.__MONGO_URI__,
  `${global.__MONGO_DB_NAME__}-name-review`
)
const reviewer = "name-reviewer"
const account = "name-submitter"
const email = "name@example.test"

beforeAll(async () => {
  const db = await service.getDb()
  await db.collection<User>("users").insertMany([
    { id: reviewer, email, name: "Reviewer", privilege: Privilege.Admin },
    { id: "equal-reviewer", email, name: "Peer", privilege: Privilege.Admin },
    {
      id: "lower-reviewer",
      email,
      name: "Mod",
      privilege: Privilege.Moderator,
    },
  ])
})

afterAll(async () => {
  await (await service.getClient()).close()
})

const review = async (id: string) =>
  ((await service.reviewNames(reviewer, id)).body as NameReview[])[0]

test("isolates pending names, guards moderation revisions and keeps manual holds", async () => {
  const registration = { id: account, email, password: "example-Password" }
  expect(
    (await service.userPOST({ ...registration, name: "   " })).statusCode
  ).toBe(400)
  expect(
    (await service.userPOST({ ...registration, name: "  A  " })).statusCode
  ).toBe(400)
  const created = await service.userPOST({
    ...registration,
    name: "  PaperCrane One  ",
  })
  expect(created.statusCode).toBe(201)
  expect(JSON.stringify(created.body)).not.toContain("PaperCrane")

  const self = await service.userGET(account, account)
  expect(self.headers?.["Cache-Control"]).toBe("private, no-store")
  expect((self.body as SelfProfile).nameModeration?.pendingName).toBe(
    "PaperCrane One"
  )
  expect(
    JSON.stringify((await service.userGET(account, reviewer)).body)
  ).not.toContain("PaperCrane")
  expect(
    JSON.stringify((await service.userListGET(reviewer)).body)
  ).not.toContain("PaperCrane")
  expect((await service.reviewNames(reviewer, reviewer)).statusCode).toBe(403)
  expect(
    (await service.reviewNames(reviewer, "equal-reviewer")).statusCode
  ).toBe(403)
  expect(
    (await service.reviewNames("lower-reviewer", reviewer)).statusCode
  ).toBe(403)

  const first = await review(account)
  expect(first).toMatchObject({
    name: "Community member",
    pendingName: { name: "PaperCrane One" },
  })
  expect(first).not.toHaveProperty("email")
  expect(first).not.toHaveProperty("publicRevision")
  expect(
    (await service.moderateName(account, "hide", "", reviewer)).statusCode
  ).toBe(409)
  expect(
    (await service.userPUT(account, { email: "other@example.test" }, account))
      .statusCode
  ).toBe(204)
  expect(await review(account)).toEqual(first)

  expect(
    (await service.userPUT(account, { name: "PaperCrane Two" }, account))
      .statusCode
  ).toBe(204)
  expect(
    (await service.userPUT(account, { name: "PaperCrane One" }, account))
      .statusCode
  ).toBe(204)
  expect(
    (
      await service.moderateName(
        account,
        "approve",
        first.pendingName!.revision,
        reviewer
      )
    ).statusCode
  ).toBe(409)
  const latest = await review(account)
  expect(
    (
      await service.moderateName(
        account,
        "approve",
        latest.pendingName!.revision,
        reviewer
      )
    ).statusCode
  ).toBe(204)
  const published = await review(account)
  await service.userPUT(account, { name: "PaperCrane Next" }, account)
  const pending = await review(account)
  await service.userPUT(account, { name: published.name }, account)
  expect(await review(account)).toEqual(pending)
  await service.moderateName(
    account,
    "dismiss",
    pending.pendingName!.revision,
    reviewer
  )
  const afterDismiss = await review(account)
  const comments = (await service.getDb()).collection("comments")
  const common = {
    userId: account,
    parentId: "review-thread",
    dateCreated: new Date(),
  }
  await comments.insertMany([
    { ...common, id: "published", text: "Visible", isApproved: true },
    { ...common, id: "held", text: "Pending comment", isApproved: false },
    {
      ...common,
      id: "hidden",
      text: "Manually hidden",
      isApproved: false,
      heldBy: reviewer,
    },
    { ...common, id: "deleted", text: null, dateDeleted: new Date() },
  ])
  const publicationBefore = await comments
    .find({ userId: account })
    .sort({ id: 1 })
    .toArray()

  expect(published.name).toBe("PaperCrane One")

  expect(
    (
      await service.moderateName(
        account,
        "hide",
        afterDismiss.publicRevision!,
        reviewer
      )
    ).statusCode
  ).toBe(204)
  expect(
    (await service.userPUT(account, { name: "  Safe Replacement  " }, account))
      .statusCode
  ).toBe(204)
  const replacement = await review(account)
  expect(replacement.name).toBe("Community member")
  expect(replacement.pendingName?.name).toBe("Safe Replacement")
  expect(
    (
      await service.moderateName(
        account,
        "dismiss",
        replacement.pendingName!.revision,
        reviewer
      )
    ).statusCode
  ).toBe(204)
  expect(
    ((await service.userGET(account, account)).body as SelfProfile)
      .nameModeration
  ).toEqual({ manuallyHeld: true })

  const publicationAfter = await comments
    .find({ userId: account })
    .sort({ id: 1 })
    .toArray()
  expect(publicationAfter).toEqual(publicationBefore)

  await service.userPUT(account, { name: "Another Name" }, account)
  const beforeDeletion = await review(account)
  await service.userDELETE(account, account)
  expect(
    (
      await service.moderateName(
        account,
        "approve",
        beforeDeletion.pendingName!.revision,
        reviewer
      )
    ).statusCode
  ).toBe(404)
})

test("creates an active guest when a trimmed name needs review", async () => {
  const created = await service.gauthPOST({
    name: "  PaperCrane Guest  ",
    email,
  })
  expect(created.statusCode).toBe(200)
  if (typeof created.body === "string") throw new Error(created.body)
  const { id } = created.body
  const self = (await service.userGET(id, id)).body as SelfProfile
  expect(self.name).toBe("Community member")
  expect(self.challenge).toBeTruthy()
  expect(self.nameModeration?.pendingName).toBe("PaperCrane Guest")
})
