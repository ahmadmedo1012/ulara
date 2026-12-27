# Isolated Android acceptance

Manual runs of the `mobile-capture-r366` workflow. Nothing here runs on push.

| `matrix_set` | Inputs | What it exercises |
| --- | --- | --- |
| `lecture-preflight` | `include_ios=false`, no `candidate_sha` | Emulator isolation only. No product. |
| `lecture-android` | `include_ios=false`, full `candidate_sha`, `journey` = `lecture`, `teacher` or `teacher-exam` | Release APK of that commit against a disposable local backend, loopback network only. |
| `font-writes` | `include_ios=false`, full `candidate_sha` | Cold launches of the release APK, one write per boot font file. |

A green run proves only the selected row, on an API 34 emulator. It is not a
physical device, TalkBack or iOS result. Check that the named job ran and was
not skipped.
