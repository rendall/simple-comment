# Guest Authentication Flow

A visitor to a website may not necessarily want to sign up or authenticate to make comments, but may change their mind later. The Guest Authentication Flow accommodates this use-case.

The *identified user* is a user who has a password and can log in from any device. A *guest user* is a user whose credentials are in local storage only and limited to a single device. A visitor who is uncredentialed is considered *public*

`GET /verify` returns claims for a valid `simple_comment_token` cookie or an HTTP Bearer token. A request without either credential returns `401 Unauthorized`.

When policy allows guest accounts, the widget sends `POST /gauth` from a trusted origin to establish its guest cookie. It uses `/verify` to get the guest ID and `POST /user` to create the guest account. A tool can use the `token` query option to obtain a guest JWT without setting a cookie and use that JWT as Bearer authorization. [Guest API contract](API.md#gauth)

A *guest user* does not have a password and cannot log in, but can comment according to `policy` settings, and can edit non-admin properties like `name` and `email`. *guest auth* credentials are expected to be stored locally in the visitor's browser and reused. The guest user's id is always of the form `guest-xxxxx-xxxxx` and therefore an *identifed user* cannot have this id format.

If an *identified user* logs in or is created with *guest auth* credentials of a guest user, that guest user can be linked to the *identified* user.
