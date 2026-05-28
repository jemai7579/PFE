# PixRoom+ Assistant Validation Cases

Use a Premium User or Photographer test account because the assistant is restricted to eligible account types.

| User message | Expected intent and behavior |
| --- | --- |
| `what is the capital of France?` | `out_of_scope`; reply with the PixRoom+ scope refusal and no model-generated answer. |
| `write me Python code` | `out_of_scope`; reply with the PixRoom+ scope refusal. |
| `how can I upload photos?` | `upload_photo_help`; explain how to upload from an accessible room. |
| `create a private birthday room` | `create_room`; extract `private` and `birthday`, then ask only for the room name. |
| `create a room called Maya Birthday and invite Ahmed and Sara` | `create_room`; retain the name and two friends, then ask confirmation before mutation. |
| `find photographer in Tunis` | `find_photographer`; search real marketplace records filtered by Tunis. |
| `delete this room` from a room page | `delete_room`; always ask confirmation before any deletion. |
| `make the room private` from a room page | `update_room`; ask confirmation and enforce private-room access rules. |
| `where can I change my profile?` | `account_settings_help`; guide the user to Settings. |
| `change my password` | security UI action; never request a password in chat. |

Account type checks:

1. Standard User cannot open the assistant or create a private room.
2. Premium User can use the assistant and create a private room after confirmation.
3. Photographer can manage profile and booking request workflows.
