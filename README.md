# Monito Monita Draw

Draw secret gift partners for a group. Everyone gets a private link that shows
only their own match. The organizer's page never shows who drew whom, so the
organizer can play too. After opening their match, people can chat anonymously with
their giftee and with their own secret Monito/Monita, without anyone's name being shown.

## Run it

```bash
npm install
npm start
```

Open http://localhost:3000. Data is saved in `data.db` (SQLite) next to the server.
Run the tests with `npm test`.

## How it works

1. The organizer enters names, a budget, a date and optional "keep apart" rules.
2. The server draws (cryptographically random, no self draws, no swaps unless allowed,
   rules honored) and stores the result.
3. The organizer lands on `/g/<secret>` with one private link per person
   (`/r/<secret>`) and copy buttons for a ready-made message.
4. Each person opens their link, taps **Open my match**, and sees only their own match.
   The organizer's page shows who has opened theirs.
5. Under the match there is a **Secret chat** with two tabs: the person you drew (they never see
   your name) and your own secret Monito/Monita (you never see theirs). Quick-question buttons
   help you ask about sizes, allergies and wishes. New messages appear by themselves (the page
   checks every few seconds) and the tab shows a badge for unread ones.

| File | Role |
| --- | --- |
| `draw.js` | The draw. Pure function with tests. |
| `chat.test.js` | Tests for the anonymous chat (who can read what, limits, redraw, delete). |
| `public/chat.js` | The chat box on the reveal page. |
| `public/pets.js`, `common.js`, `style.css` | The cat and dog avatars, Christmas decorations and all styling. |
| `server.js` | Express API, SQLite storage, validation, rate limits, security headers. |
| `public/index.html`, `create.js` | Create a group. |
| `public/admin.html`, `admin.js` | Organizer page: links, who opened, draw again, delete. |
| `public/reveal.html`, `reveal.js` | A person's reveal page. |

API:

- `POST /api/groups` creates a group and draws, returns `{ adminToken }`
- `GET /api/groups/:adminToken` organizer view (names, links, opened or not; never matches)
- `POST /api/groups/:adminToken/redraw` draws again and replaces every link
- `DELETE /api/groups/:adminToken` deletes the group
- `GET /api/reveal/:token/hello` who the link is for (no match, not counted as opened)
- `GET /api/reveal/:token` the match (counted as opened)
- `GET /api/chat/:token` for the two tabs: whether each thread is open and how many messages are unread
- `GET /api/chat/:token/giftee|monito?after=<id>` messages of one thread, oldest first (marks the other side's as read)
- `POST /api/chat/:token/giftee|monito` sends `{ "text": "..." }` (up to 500 characters)

How the chat stays anonymous: a thread belongs to a giver and their giftee, and the server picks it
from the private token in the request. Responses contain only `id`, `mine`, `text` and `at`. No names,
ids or tokens of the other person are ever sent, and the Monito tab shows a gift icon instead of a
pet (a pet chosen from their name would give them away). The Monito side unlocks only after that
person has opened their match. Limits: 500 characters per message, 400 messages per thread, 20 sends
and 90 reads per minute per person. Drawing again deletes every chat, because the pairs change.

## Privacy, honestly

- Links hold a long random secret. There are no accounts, so **whoever has a link can open it**.
  Tell people not to forward theirs.
- The server stores every match in `data.db`. Nobody sees them in the app, but whoever runs the
  server can read the database. Run it yourself, or on a host you trust.
- Reveal pages are `noindex`, `no-store` and send `Referrer-Policy: no-referrer`, so links do not
  leak through search engines, caches or the Referer header. Chat apps that preview a link only
  fetch an empty page, and a match is only counted as opened after the person taps the button.
- Chat messages are stored in `data.db` too. The app never shows them to the organizer, but whoever
  runs the server can read the database, like the matches. Anonymity is between the players. It does
  not hide what people write: a hint like "I sit next to you" gives the Monito away, so tell people to
  keep their messages free of clues about who they are.
- Groups, matches and chats are deleted automatically after 60 days.

## Deploy

1. Push to GitHub and create a Web Service on Render or Railway. Build: `npm install`. Start: `npm start`.
2. Set `TRUST_PROXY=1` so rate limits see real visitor addresses.
3. Free hosts wipe local files on restart. Attach a persistent disk and point `DB_FILE` at it
   (for example `/var/data/data.db`), or move the three tables to Postgres.
4. Serve it over HTTPS (Render and Railway do this for you), since links are secrets.

## Ideas for next

- Real-time chat with WebSockets or server-sent events instead of checking every few seconds.
- Let each person add their own wishlist after they open their link.
- Email or SMS the links (for example with Resend or Twilio) instead of copying messages.
- Add a "reveal day" mode that shows who had whom after the exchange.
