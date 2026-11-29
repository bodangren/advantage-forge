# Classroom book-page view

The phone book page needs a quiet background. The wide song master stays for video.

- Stage: `book-page-stage.json`. Spec: `book-page-spec.json`.
- Render command: `node --import tsx scripts/song-record.ts stills docs/storytime-classroom-mockups/book-page-spec.json docs/storytime-classroom-mockups/book-page-stage.json --out out/sprouts-classroom-review/phase2/task4 --at 2 --portrait`, then downscale the 1080x1920 still to 390x844.
- Phone render: `out/sprouts-classroom-review/phase2/task4/book-page-phone.png`.
- Master render: `out/sprouts-classroom-review/phase2/task4/still-002.00.png`.

## Composition

- One low desk and one chair sit in the central field.
- The lesson object is the built `ball` prop at scale 1.6 on the desk top.
- No cast, no student face, no text, and no royal image.
- The upper field holds the LINE controls. The lower floor field holds the book line.
- The camera uses `cameraPortrait` at stage `(-1.2, -2.4)`, 4.5 m back, at desk-top height.

Workbooks captures the still through the `window.__bookStill` hook. The re-render of the book pages belongs to the Workbooks card.
