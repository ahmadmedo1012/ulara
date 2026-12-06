# theme-factory — applied

Scope: both themes — `tokens/tokens.css` `[data-theme="light"|"dark"]` + `base.css` color-scheme.
Method run: theme-factory's "every token has a twin, both measured" audit.

Findings
1. Two theme blocks exist (light line 631, dark line 875) and every role token is re-declared
   in both; `tokens.generated.css` carries the dark block too.
2. `color-scheme` is scoped (`light` on html, `dark` on `[data-theme="dark"]`) so form
   controls and scrollbars follow without per-component code.
3. Measured parity exists: r393 re-keyed `--gold-ink`/`--border-strong` per theme because a
   shared bare `:root` leaked night values into day (measured 3.53:1). That is the skill's
   exact trap, already found and fixed by the repo.

Status: satisfied by evidence; the skill's palette generator is BLOCKED-BY-LAW (identity fixed).
