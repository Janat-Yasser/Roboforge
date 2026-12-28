# validation

The checks: too much voltage on a pin, two parts on one address, a missing ground, a battery that can't keep up.

- `rules/`: one file per subject, such as `electrical.ts` or `power.ts`
- `engine.ts`: runs the rules and collects what they find

**To add a check**, add a rule to the file it fits. Say what is wrong, with which part, and how to fix it.

Uses `spec` and `ir`. Test it with `pnpm test packages/validation`.
