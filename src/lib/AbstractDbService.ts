import type { ConnectionSnapshot, PageSelection, Webpage } from "./webpage"
import type { HeldPage } from "./held-comments"
import type { HeldSelection } from "./held-query"
import type {
  AuthToken,
  Comment,
  CommentId,
  Discussion,
  TopicId,
  Error,
  Success,
  User,
  UserId,
  Topic,
  AdminSafeUser,
  PublicSafeUser,
  UpdateUser,
  NewTopic,
  NewUser,
  GuestProfile,
  GuestSession,
  TokenClaim,
} from "./simple-comment-types"
import type { TopicPage, TopicQuery } from "./topic-query"

export abstract class AbstractDbService {
  /**
   * Accept a user name and password, return authentication token
   *
   * returns AuthToken
   **/
  abstract authPOST: (
    username: string,
    password: string
  ) => Promise<AuthToken | Error>

  /**
   * Create user
   * returns Success | Error
   **/
  abstract userPOST: (
    newUser: NewUser,
    authUserId?: UserId
  ) => Promise<Success<User> | Error>

  /**
   * Read user
   *
   * userId byte[]
   * returns User
   **/
  abstract userGET: (
    userId?: UserId,
    authUserId?: UserId
  ) => Promise<Success<Partial<User>> | Error>
  /**
   * Read all users
   *
   * returns List
   **/
  abstract userListGET: (
    authUserId?: UserId
  ) => Promise<Success<AdminSafeUser[] | PublicSafeUser[]> | Error>

  /**
   * Update user
   *
   * userId byte[]
   * returns Success
   **/
  abstract userPUT: (
    targetId: UserId,
    user: UpdateUser,
    authUserId?: UserId
  ) => Promise<Success<User> | Error>

  /**
   * Delete user
   *
   * userId byte[]
   * returns Success
   **/
  abstract userDELETE: (
    userId: UserId,
    authUser: UserId
  ) => Promise<Success | Error>

  /**
   * Create a comment
   *
   * topicId byte[] or commentId byte[]
   * returns Comment
   **/
  abstract commentPOST: (
    parentId: TopicId | CommentId,
    text: string,
    authUser?: UserId
  ) => Promise<Success<Comment> | Error>

  /**
   * Read a comment
   *
   * topicId byte[]
   * commentId byte[]
   * returns Comment
   **/
  abstract commentGET: (
    targetId: TopicId | CommentId,
    authUserId?: UserId
  ) => Promise<Success<Comment | Discussion> | Error>

  /**
   * Update a specific comment
   *
   * topicId byte[]
   * commentId byte[]
   * returns Comment
   **/
  abstract commentPUT: (
    targetId: CommentId,
    text: string,
    authUser?: UserId
  ) => Promise<Success<Comment> | Error>

  /**
   * Delete a specific comment
   *
   * topicId byte[]
   * commentId byte[]
   * returns Success
   **/
  abstract commentDELETE: (
    commentId: CommentId,
    authUserId?: UserId,
    deletedReason?: string
  ) => Promise<Success | Error>

  abstract commentListGET: (
    query: HeldSelection,
    authUserId?: UserId
  ) => Promise<Success<HeldPage> | Error>

  abstract commentAPPROVE: (
    commentId: CommentId,
    reviewedText: string,
    authUserId?: UserId
  ) => Promise<Success | Error>

  abstract commentHOLD: (
    commentId: CommentId,
    reason: string,
    authUserId?: UserId
  ) => Promise<Success | Error>

  abstract gauthPOST: (
    profile: GuestProfile
  ) => Promise<Success<GuestSession> | Error>

  /**
   * Create a discussion
   *
   * discussionId
   * authUserId
   * returns Success 201
   **/
  abstract topicPOST: (
    topic: NewTopic,
    authUserId?: UserId
  ) => Promise<Success | Error>

  /**
   * Read specific discussion
   *
   * discussionId
   * returns Discussion
   **/
  abstract topicGET: (
    discussionId: string,
    authUser?: UserId,
    webpage?: Webpage
  ) => Promise<Success<Discussion> | Error>

  abstract connectionGET: (
    authUserId: UserId | undefined,
    origins: string[],
    selection?: PageSelection | TopicQuery
  ) => Promise<Success<ConnectionSnapshot | Webpage | TopicPage> | Error>

  /**
   * Read a list of all discussions
   * Discussion discovery
   *
   * returns List
   **/
  abstract topicListGET: (
    authUser?: UserId
  ) => Promise<Success<Discussion[]> | Error>

  abstract topicPageGET: (
    query: TopicQuery,
    authUserId?: UserId
  ) => Promise<Success<TopicPage> | Error>

  abstract topicPUT: (
    discussionId: string,
    topic: Partial<Pick<Topic, "title" | "isLocked">>,
    authUserId?: UserId
  ) => Promise<Success<Topic> | Error>

  /**
   * Delete a discussion
   *
   * discussionId
   * returns Success
   **/
  abstract topicDELETE: (
    discussionId: string,
    authUser?: UserId
  ) => Promise<Success | Error>

  abstract authDELETE: (rawUrl?: string) => Promise<Success | Error>

  abstract verifyGET: (
    authToken: AuthToken
  ) => Promise<Success<TokenClaim> | Error>

  /**
   * Close connections, cleanup
   **/
  abstract close: () => Promise<void>
}
