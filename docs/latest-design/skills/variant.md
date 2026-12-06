# variant — applied

Scope: component variants — how the repo chooses between them.
Method: the skill's build-multiple-then-iterate loop, applied to the branch's own change.

Findings
1. For the plan plate there is no design choice to iterate: the fix is dimensional (760×740), not
   stylistic. One variant, no picker.
2. For the two CSS declarations, the alternative (wrapping the button in a hover gate, or setting the
   touch-action per component) was considered and rejected: one declaration at the control seat
   covers every consumer and cannot diverge.
3. Existing shipped variants (plate stage/strip, button wipe/roll) were reviewed, not rebuilt.

Status: applied as a variant decision; no picker page built.
