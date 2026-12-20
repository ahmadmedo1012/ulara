# Wave 5: Teacher grade and attendance evidence

The Teacher offering roster and offering analytics responses each include an additive `metricEvidence` object. Existing clients can ignore it. A client paired with an older backend may not receive it, so the display treats an absent object as unverified rather than guessing from the legacy values.

| Field | Meaning |
| --- | --- |
| `gradedArtifactCount` | Number of grade rows and graded submissions with a usable percentage. A valid grade of zero counts; an unset grade or non-positive maximum does not. |
| `countableAttendanceRecordCount` | Present, late and absent marks in the returned attendance sample. Excused and unmarked sessions do not count. |
| `observedAttendancePct` | Weighted percentage of those recorded marks: present gets full credit, late gets half, and absent gets none. `null` means no countable marks. A literal `0` is an observed result. |

The attendance sample uses the existing offering limits. It is not the Teacher dashboard's cross-offering attendance aggregate and is not the roster's legacy opportunity-based risk input. No prior numeric field, risk policy, query scope or permission changed. The existing generic OpenAPI success envelopes are unchanged for these two routes; the seeded API contract test verifies the nested fields in the actual response.
