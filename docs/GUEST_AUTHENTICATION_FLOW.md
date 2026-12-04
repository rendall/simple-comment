# Guest Authentication Flow

Guest participation lets visitors comment using a guest identity and manage their own guest profile. Site policy controls guest account creation and participation. [Participation policy](POLICY.md)

## First guest sign-in

When policy allows new guest accounts, the widget sends `POST /gauth` from a trusted origin. The API sets the deployment’s active [HttpOnly session cookie](API.md#session-cookies). The widget uses `GET /verify` to read the guest ID from the token claims, then calls `POST /user` to create the guest account.

A tool can use `POST /gauth?token=true` to receive a guest JWT without setting a cookie. Send that JWT as an HTTP Bearer token to verify it and create the guest account. [Guest API contract](API.md#gauth)

## Returning guests and sign-out

If the session cookie is missing or expired, startup verification returns `401` and the widget shows the visitor as signed out. A usable guest ID and challenge stay in the existing browser record. Recovery starts the next time the visitor chooses to continue as a guest.

The widget sends the saved credentials to `POST /auth`, then checks that the session and profile identify the saved guest. Once verified, the visitor can manage comments they previously posted under that identity.

If the saved pair is missing or unusable, or `POST /auth` rejects it as bad credentials or an unknown user, the widget can try creating a new guest if site policy allows it. A rejected pair stays saved until a replacement is verified. Temporary sign-in errors and failed verification preserve the saved pair for retry.

Successful sign-out expires the active session cookie and clears the saved record, including the guest credentials. Successful sign-in as another user replaces the saved record. Guest recovery is best effort. Register an account for reliable long-term control over your comments. [Guest identity recovery #213](https://github.com/rendall/simple-comment/issues/213)
