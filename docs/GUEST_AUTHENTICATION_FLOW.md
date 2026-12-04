# Guest Authentication Flow

Guest participation lets visitors comment using a guest identity and manage their own guest profile. Site policy controls guest account creation and participation. [Participation policy](POLICY.md)

## First guest sign-in

When policy allows new guest accounts, the widget sends `POST /gauth` from a trusted origin. The API sets the deployment’s active [HttpOnly session cookie](API.md#session-cookies). The widget uses `GET /verify` to read the guest ID from the token claims, then calls `POST /user` to create the guest account.

A tool can use `POST /gauth?token=true` to receive a guest JWT without setting a cookie. Send that JWT as an HTTP Bearer token to verify it and create the guest account. [Guest API contract](API.md#gauth)

## Returning guests and sign-out

When a visitor continues as a guest and the widget has their saved guest ID and challenge, it tries `POST /auth` with those credentials. It falls back to creating a new guest if either credential is missing or the API reports bad credentials or an unknown user. Other sign-in errors and verification failures after sign-in let the visitor retry.

Successful sign-out expires the session cookie and clears the widget's saved user record, including the guest credentials stored there. A `401` on startup also clears that record. Recovery when the session is missing or expires is tracked separately. [Guest identity recovery #213](https://github.com/rendall/simple-comment/issues/213)
