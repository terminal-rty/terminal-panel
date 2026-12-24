# Security Policy

## Reporting a vulnerability

Do not open a public issue for a security problem.
Contact the owner (terminal-rty) privately on GitHub.

Please include: affected version, steps to reproduce, and the expected impact.
Do not include real credentials, private keys or production data.

## Security model (short)

- First-run owner setup needs a one-time setup code and an owner-chosen password.
- No default admin account exists.
- Passwords use scrypt hashing. Sessions use HttpOnly, SameSite=Lax cookies (Secure on HTTPS).
- Server SSH credentials and Xray configs are encrypted at rest with AES-256-GCM.
- The master key must be kept separate from backups.
- The panel sends strict security headers and a strict Content Security Policy.
- SSH targets block private, loopback, link-local, CGNAT and metadata addresses by default.
- Restore checks backup integrity first. Backups are not publicly downloadable.
- Audit logs never store raw secrets.

## Supported versions

Only the latest release receives security fixes.

## Never do this

- Do not paste passwords, private keys or API secrets into issues or chat.
- Do not test against servers or accounts that you do not own.
