# Sprouts school gate and bus stop

A street shot for hello, goodbye, and transport words. The camera looks north from the south-east.
No actor, no student face, no text, no flag, and no royal image.

## Component list derived first

| Component | Source | Action |
| --- | --- | --- |
| School gate | Fable Chibi Sprouts addition 3 | new pastel open gate storytime-school-gate (built gate is a dungeon portcullis) |
| Bus shelter | Fable addition 3 and Astra addition 1 | new pastel shelter storytime-bus-shelter; no built shelter exists |
| Raised curb | Astra Chibi Sprouts addition 1 | new pale block storytime-curb |
| Yellow school bus | built storytime-school-bus | reused at scale 3 for a street shot |
| Footpath and road | built footpath-straight, meadow-ground | replaced by one seamless storytime-street-ground; tile seams were visible in the first render |
| Bench and bush | built bench, bush-lite | reused |
| Backdrop and ridge | curved sky dome from task 1 | flat storytime-backdrop-day for a wide shot; reused storytime-hill-line |

## Layout

- Gate at (-3.6, -4) faces the camera. The pale footpath runs from the gate to the road at z = 6.
- Bus at (0.6, 3.2), scale 3, faces +Z. Its door is on the +X side, facing the shelter at (5.2, 2.6).
- The curb row at z = 5.1 marks the waiting bay. The bench sits beside the shelter.
- Camera for review: az 15, el 22, dist 26, tx 0, ty 1.2, tz 0. Positive elevation puts the
  camera above the street so the whole bay, the gate, and the bus door read in one shot.
