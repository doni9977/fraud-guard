# ADR-006: Accounts with a short access token and a server-side session

- **Status:** Accepted (December 2026)
- **Drivers:** FR-06 (accounts), FR-04 (history), FR-08 (administrator role), NFR-03 (several backend instances), NFR-06 (privacy).

## Context
FR-06 asks for registration by e-mail, hashed passwords (bcrypt or Argon2), JWT, password recovery and a profile. An account keeps the history on every device and owns the connected sources. Checking a message must still work without an account.

## Options
1. **JWT only, valid for several days.** + no session table. − cannot be cancelled: a stolen token works after sign-out and after a password change.
2. **Session cookie only.** + simple, can be cancelled. − every endpoint needs protection against requests forged by other websites; inconvenient for other API clients; no JWT (FR-06).
3. **JWT for 15 minutes, a session in the database, a refresh token in a cookie.** + can be cancelled at once; the token that lives for 30 days is out of reach of scripts in the page. − one more database query per request; the web application has to renew the token.

## Decision
Option 3.
- **Access token:** JWT (HS256, key `JWT_SECRET`). The web application keeps it in memory only. Every request also checks the session, so sign-out, a new password and a new role work at once.
- **Refresh token:** a random value in a cookie (`HttpOnly`, `SameSite=Strict`, only for `/api/v1/auth`); the database has its SHA-256 hash. It works once. A second use later than 30 seconds means that it was stolen and closes the session.
- **Passwords:** Argon2id with a random salt (19 MiB, 2 passes, the OWASP recommendation). They are hashed, not encrypted: no key can turn the hash back into the password. A new password needs 8 characters and must not be a common one (NIST SP 800-63B).
- **Recovery:** a link by e-mail, valid for 30 minutes and for one use. The new password closes all sessions.
- **Administrator:** the role is given only by a command on the server, `api admin grant <e-mail>`, never through the API.

## Consequences
- All backend instances need the same `JWT_SECRET`. Request limits are counted by each instance separately.
- The web application and the API must be on one site, otherwise the browser does not send the cookie (`docs/architecture.md`, section 7).
- Recovery needs a mail server. Without one a local backend writes the link to its log.
- Registration shows whether an address already has an account, and addresses are not confirmed by e-mail. Both are accepted for the prototype.
- Accounts add personal data (e-mail and name). Deleting an account removes them together with its history, sources and reports.
