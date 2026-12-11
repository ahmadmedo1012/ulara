# Ulara visual audit and repair plan

Base: `4e0b444796d31ab26e285fc6546091ffd3b91542` (`main` on 2026-12-11). Fixes are isolated on the audit branch. Production is only a read-only reference; candidate checks run locally or in branch CI. No production deployment, baseline rewrite, or modified pinned tests.

| ID | Severity | Surface and reproduction | Acceptance criteria | State |
| --- | --- | --- | --- | --- |
| SW-02 | High | Open the signed-in student dashboard at 390 × 844 RTL with its mobile dock visible. The scroll viewport ends at y=678; the dock begins at y=761.56. Institution and other signed-in homes show the same cut. The main column and the scroll viewport reserve the dock separately. | The scroll viewport ends within 5 px of the dock without passing under it. The last focused action stays visible and hittable. Desktop geometry is unchanged. | Fixed in `336d5539`. Local Chromium RTL regression at 360/390/430: gaps 85.6/83.6/83.6 px → 3.6/1.6/1.6 px; last dashboard action focused and hit-tested successfully; 1440 × 900 unchanged. |
| SW-03 | High | Student desktop sidebar, RTL, light/dark. The legacy drawer fill paints over the selected row's amber marker, leaving the label and icon on the wrong background. Section labels also need separate contrast checks. | Selected label at least 4.5:1, icon at least 3:1, with a clear current-page cue. Check desktop and drawer, light/dark, and test inactive section labels. | Legacy fill suppressed in the shell; section headings and group toggles share the rail text seat. Local Chromium 1440 × 900 screenshots inspected in both themes; touch drawer checks pending. |
| SW-01 | High | Student dashboard, dark, at 390 × 844. The Continue card's lecture subtitle, metadata, and station count nearly disappear. | Subtitle and metadata at least 4.5:1 in each theme; selected station distinct and Continue behavior intact. | Patch integrated as `15759754`. Dark 390 × 844 before/after inspected; signed-in audit measured 8.62:1. Integrated E2E checks pending. |
| PW-01 | High | Public `/campus` hero, dark at 390 × 844. The secondary CTA text is nearly the same color as the button. | Text at least 4.5:1 in both themes; preserve primary/secondary order and navigation. Check shared hero variants. | Confirmed by public web audit; candidate pending. |

## Order of work

1. Shared shell: restore the missing mobile reading area, then the active navigation cue and sidebar labels. Check focus and end of scroll before accepting layout changes.
2. Apply independent public and signed-in patches. Re-check each on the combined tree in the original states, plus contrasting viewport/theme controls.
3. Add native findings and patches after platform-specific verification. Mark environments, routes and states not yet exercised, and separate baseline failures from candidate failures.
