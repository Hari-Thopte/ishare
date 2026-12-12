# Deaf/ISL educator review workflow

Software cannot certify linguistic accuracy. Every word currently carries `educatorReviewStatus: "pending"` and must remain visibly pending until a qualified Deaf/ISL educator approves it.

For each term, the reviewer should verify:

1. The linked ISLRTC video is the intended word and remains available.
2. Handshape, orientation, movement, location, handedness, and repetition are described accurately.
3. Facial grammar and other non-manual markers are included where meaningful.
4. Hindi/English glosses and usage context do not imply English word order is ISL grammar.
5. Regional variation or ambiguity is disclosed.
6. The animated memory cue cannot reasonably teach an incorrect sign.
7. The quiz distractors do not make visually identical cues ambiguous.

Approval requires the reviewer’s name, role/affiliation, review date, content version, and permission to display that attribution. Only then should `educatorReviewStatus` change to `approved`.

The UI fails closed: it shows the `Educator Approved` badge only when the status is approved **and** the record includes a named verified reviewer plus a review date. A status field on its own always renders as pending.

New recordings require written consent covering intended use, storage, editing, attribution, withdrawal, and model-training exclusion or inclusion. Ishare does not ship or claim educator approval without this external process.
