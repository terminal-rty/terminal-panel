# TASKS — Structured Task Queue

Statuses: TODO, IN_PROGRESS, BLOCKED, READY_FOR_REVIEW, DONE

## T-001 Preserve current work
- Priority: High
- Status: DONE
- Dependencies: none
- Acceptance: dedicated local branch created; only reviewed source files staged; no secrets staged.
- Verification: git status, git diff --cached.

## T-002 File protection
- Priority: High
- Status: DONE
- Dependencies: T-001
- Acceptance: .gitignore and .dockerignore protect sensitive files; safe examples kept; git check-ignore verified.
- Verification: git check-ignore test paths.

## T-003 Secure first-run setup
- Priority: High
- Status: DONE
- Dependencies: T-002
- Acceptance: no admin/admin auto-creation; setup requires code + owner password; concurrency-safe; rate limits and CSRF preserved; migration warning for legacy default admin.
- Verification: panel tests pass.

## T-004 Data persistence and key safety
- Priority: High
- Status: DONE
- Dependencies: T-002
- Acceptance: missing key with existing db fails safely; directory checks; storage diagnostics endpoint; migrations preserved.
- Verification: tests + node --check.

## T-005 Safe backup and restore foundation
- Priority: Medium
- Status: DONE (foundation)
- Dependencies: T-004
- Acceptance: VACUUM INTO backup, integrity validation, metadata, restore with recovery point and overwrite guard.
- Verification: new tests in panel/test/backup.test.js.

## T-006 Automated testing (CI)
- Priority: Medium
- Status: DONE (workflow file)
- Dependencies: T-001
- Acceptance: GitHub Actions workflow with Node 22, npm ci, tests, syntax check, Docker build.
- Verification: file present; not executed.

## T-007 Project management documentation
- Priority: Medium
- Status: DONE
- Dependencies: none
- Acceptance: AGENTS.md, ROADMAP.md, TASKS.md, DEVELOPMENT.md, CHANGELOG.md, HANDOFF.md updated.
- Verification: files present.

## T-008 Storage diagnostics tests
- Priority: Medium
- Status: TODO
- Dependencies: T-004
- Acceptance: tests for restart, existing db, missing key, invalid storage in temp dirs.
- Verification: panel tests.

## T-009 Backup tests
- Priority: Medium
- Status: TODO
- Dependencies: T-005
- Acceptance: tests for backup creation, integrity validation, restore into temp dir.
- Verification: panel tests.