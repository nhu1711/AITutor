# Testing rules

- Add a focused regression test with each behavior change.
- Test UI through user-visible behavior and mock network boundaries; do not test implementation details.
- Test controller status/body behavior and validation failures. Run lint, typecheck, tests, and builds relevant to changed code.
