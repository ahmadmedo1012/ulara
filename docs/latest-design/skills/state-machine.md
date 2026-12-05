# state-machine — applied

Scope: N/A surface — the skill renders every state of a component on a throwaway page with a
switcher, for a human to work on.
Method applied to the nearest real surface: the state inventory is already pinned by tests.

Findings
1. The states that matter are covered by shipped, throwaway-free instruments: the r305/r308 belts and
   `primitives` stories render loading/empty/error/denied states live in the suite.
2. A throwaway route would add a page the owner did not ask for and would need a lazy chunk against
   the ceiling — recorded, not built.

Status: N/A surface; state coverage verified in tests instead of a throwaway page.
