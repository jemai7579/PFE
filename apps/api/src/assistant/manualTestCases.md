# PixRoom+ Assistant Manual Test Cases

## Case 1: Create Room With Temporary Values

1. User: `create a room`
2. Assistant should ask for missing information and include `room.name` in `missingFields`.
3. User: `pass` (also test `skip`, `passe`, `n'importe quoi`, `just continue`, `continue`, `met n'importe quoi`, `use default`, and `use temporary values`)
4. Assistant should fill safe defaults and ask for confirmation.
5. User: `yes`
6. Assistant should create the room.

Expected result: a private room named `Untitled Room <date>` is created.
The assistant must not reply: `I cannot use temporary values for required fields. Missing: room.name.`

## Case 2: Create Room And Invite A Named Friend

1. User: `create a room and invite Ahmed`
2. Assistant should keep `Ahmed` as the only invite target.
3. If room details are missing, user can say `pass`.
4. Assistant should fill only safe room defaults and ask for confirmation.
5. User: `yes`
6. Assistant should create the room and invite Ahmed if Ahmed is an accepted friend.

Expected result: no random friends are selected.

## Case 3: Invite Unknown Friends

1. User: `invite my friends`
2. Assistant should ask which friends to invite.
3. User: `pass`
4. Assistant should refuse to invent friend names.

Expected result: assistant says it cannot choose friends automatically.
No random or placeholder friends are invited.

## Case 4: Delete Unknown Room

1. User: `delete a room`
2. Assistant should ask which room.
3. User: `pass`
4. Assistant should refuse to choose a room automatically.

Expected result: no room is deleted without a room reference and confirmation.

## Case 5: Create Named Room And Invite Friend

1. User: `create a room called larousa and invite a friend called boff`
2. Assistant should ask: `I will create a private room called 'larousa' ... and invite boff. Do you confirm?`
3. User: `yes`
4. Assistant should create `larousa`.
5. Assistant should invite only `boff` if `boff` is an accepted friend.

Expected result: the assistant never replaces `larousa` with `Untitled Room <date>`.

## Case 6: Rename Room

1. User: `change larousa name to mariem`
2. Assistant should ask for confirmation before updating.
3. User: `yes`
4. Assistant should update the room name from `larousa` to `mariem`.

Expected result: no update happens before confirmation.

## Case 7: Photographer Suggestions

1. User: `help me choose a photographer for a wedding`
2. Assistant should query real photographer users from the platform.
3. Assistant should show 3 to 5 matching suggestions if available.
4. Assistant should ask whether to open a profile, save a photographer, or send a booking request.

Expected result: no invented photographers are shown.

## Case 8: Provide Room Name After Missing Prompt

1. User: `create a room`
2. Assistant should ask for `room.name` or allow `pass`.
3. User: `i want the room name : laroussa`
4. Assistant should confirm with `laroussa`, not `name : laroussa`.
5. User: `yes`

Expected result: room `laroussa` is created.

## Case 9: Correct Room Name During Confirmation

1. User: `create a room called laroussa`
2. Assistant should ask for confirmation with `laroussa`.
3. User: `no, call it mariem`
4. Assistant should update the pending room name to `mariem` and ask for confirmation again.
5. User: `yes`

Expected result: room `mariem` is created, and no new update intent is detected.

## Case 10: Correct Default Name After Pass

1. User: `create a room`
2. Assistant should ask for missing information.
3. User: `pass`
4. Assistant should fill an `Untitled Room <date>` name and ask for confirmation.
5. User: `bro no the name is laroussa`
6. Assistant should update the pending room name to `laroussa` and ask for confirmation again.
7. User: `yes`

Expected result: room `laroussa` is created.

## Case 11: Open Password Form Securely

1. User: `change my password`
2. Assistant should open Settings > Security and the Change Password modal.
3. Assistant should say not to send passwords in chat.

Expected result: password fields are only entered in the secure frontend form.

## Case 12: Enable Two-Factor Authentication

1. User: `enable double authentication`
2. Assistant should ask confirmation.
3. User: `yes`
4. Assistant should open Settings > Security and the Enable 2FA modal.

Expected result: password and OTP are only entered in the secure frontend form.

## Case 13: Active Sessions

1. User: `show my active sessions`
2. Assistant should call the backend sessions endpoint.
3. Assistant should show device/browser/location/last active when available.

Expected result: no tokens or secrets are exposed.
