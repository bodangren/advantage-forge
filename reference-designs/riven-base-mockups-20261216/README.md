# Riven Lands base character mockups (2026-12-16)

Three base humanoid designs (A, B, C) for the Riven Lands pack, made for the owner pick.
Each design has two four-view model sheet tries (front, three-quarter, side, back) and one
front single view. The brief and the prompts are in `docs/riven-base-mockups.md`. The source
JPEG files, the cost log, the contact sheets, and the sheet key are in
`out/riven-base-mockups/` (not committed).

The source images come from `mmx image generate` (model `image-01`, MiniMax Token Plan).
The PNG files below are converted from the JPEG files without a resize.

| File | Design | Try | Views | Pixels | Bytes | SHA-256 |
| --- | --- | --- | --- | --- | ---: | --- |
| `a-sheet-try1.png` | A | 1 | four-view sheet | 1280x720 | 894540 | `51d824e523f75655e7c11313655fc74f9b2f922f28264907430875108618b06e` |
| `a-sheet-try2.png` | A | 2 | four-view sheet | 1280x720 | 759970 | `5ab5c3a74e9fba20cd11be5e719f659dd6f33da3bf3cce52c8a7e4eaa671c9a3` |
| `a-front.png` | A | front | front single view | 832x1248 | 663009 | `5312ae35b419a3a15dff06585d6ca943a525b9e1024a37a6a15a2faaa4215282` |
| `b-sheet-try1.png` | B | 1 | four-view sheet | 1280x720 | 1022376 | `6fb782f56b733c6b02e389e5cf4556c0092b8c41588fcdbcb5e35948895a3c5e` |
| `b-sheet-try2.png` | B | 2 | four-view sheet | 1280x720 | 1041668 | `7a8b72e54578ccf7cb3acec8a2f48c74456c6053d1c294efcc3a6915d0222160` |
| `b-front.png` | B | front | front single view | 832x1248 | 1026921 | `7632185ddad1938dc0c1ca16cadcff9a537659038c70c9925cfcec95005441af` |
| `c-sheet-try1.png` | C | 1 | four-view sheet | 1280x720 | 908195 | `cce14ef31742925ea10118950445936ef427ec18c2eb7fd27bfe140c7764eb97` |
| `c-sheet-try2.png` | C | 2 | four-view sheet | 1280x720 | 796568 | `ac5b240ad2c54273e16c71faa2ec9a698682102bb70942377ac623dd52ffb309` |
| `c-front.png` | C | front | front single view | 832x1248 | 739135 | `2edbf2aa757bf20d3ee306cd33e1fe0f56414a3c53752d77e06d2abce93e2531` |

## Call count and quota

- Images made: 9 of a cap of 16.
- Calls: 9 calls made 1 image each. 3 calls failed with an API error because the ratio
  `896x1280` is invalid. Those 3 calls made 0 images. The front views use `2:3`.
- Quota: `mmx auth status` reported general interval 95% and weekly 64% before the run.
  It reported general interval 86% and weekly 63% after the run. The tool reported no quota
  value for one call.

## Contact sheets

The contact sheets are in `out/riven-base-mockups/`:

- `contact-sheet-1.png`: A try1, A try2, B try1, B try2.
- `contact-sheet-2.png`: A front, B front, C front.
- `contact-sheet-3.png`: C try1, C try2.
- `contact-sheet-key.txt`: the tile key.
