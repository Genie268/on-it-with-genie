# Flockr: what Genie has approved. Don't change these unless he asks.

Before every release: run `OUT=/tmp/before python3 tools/screens/shots.py` on the live version and `OUT=/tmp/after ...` on the new one, then `python3 tools/screens/compare.py /tmp/before /tmp/after`.
Only the screens that were meant to change may say CHANGED. Anything else gets fixed before it goes out. (Needs Playwright, Pillow and @supabase/supabase-js; see the path near the top of shots.py.)

## Approved
- Look: soft black #191918, thin lines, Plus Jakarta Sans, orange only for today and the one thing to tap. Very little overwhelm.
- Dashboard: cover with the goal on it, progress that fits the goal (bottles, books, videos, parts, days), 28 days. Seven boxes to a row, always. It should fit one phone screen when it can. One video a day for 28 days shows as ONE set of boxes, with each day's picture in its box.
- Own profile: cover, photo with a plus sign, why, then one row each for plan, people, posts, comments, settings and goal. Every row has its own icon and is folded until tapped. The goal and progress are NOT repeated here.
- Someone else's profile (Genie's words: easy to see what they want and why): short goal with "by 28 January", then their why in grey under it with no label. No "Every day" line, no "Why X is doing it". Then team button, progress, 28 days, what they've done. Comments open from the button at the top.
- "I've already achieved my goal" and "I need to change my goal" are folded at the very bottom, and ask twice. Both are the same size, plain centred text; the change one is red.
- The dashboard asks people once, under the goal, to show their why. It goes away once they answer. Genie sees everybody's why on their profile, marked as private until they show it.
- Settings: a row on Profile, with the others. No gear at the top. Phone, notifications, light mode, details, account. Nothing about the goal.
- Upload: one box ("What did you do today?") with Photo, Link, Voice.
- Links inside posts are white and bold with a thin grey line, never orange.
- No emojis as icons or buttons. No Copy or Save picture on the plan. No filters or labels on posts.
- Teams (called flocks in the code): 2 to 4 people, one team at a time. Genie's test: can it be understood without being explained? No how-it-works text, no extra labels. Ask, accept, say not now, leave, all quietly. Circles on a soft gradient that lights up when everybody uploads. No ranking between teams. Phone numbers only when the owner switches it on.

- Posts on a profile (own or someone else's) go sideways. In Community they go down, newest first.
- Chat is one design everywhere (flk/js/chat.js): full page, text, photos, voice notes, tap a message to reply, copy or delete. Members reach Genie from the round button, Profile > Message Genie, or his page. Genie sees a list of everybody who wrote, with new and not answered.
- The pinned post folds to three lines after somebody has seen it. A YouTube link in an upload shows the video and plays in place.
- Genie replies to uploads inside Flockr: round button > Uploads, oldest first. Reply or "Just mark as seen". The reply goes to that person's private chat as "On Day N: ..." with one phone notification. The admin still works the same way.
- Birthdays: a cake on the ring, first in the row, for that day only. The person is asked first on their dashboard, because the form said only the coach sees the date. Their page gets one button that opens the comments with "Happy birthday" already written.

## Words
- Say "your team" and "team up". Never "flocking", "fly with" or "in today".

## Rules
- Prices and codes never change without Genie agreeing first.
- Only Genie opens Community. Never email members without telling him first.
- A why can't be changed once it's shown, and there's no "keep it private" button. But it stays private until they tap Show it, unless they signed the form after 1:30pm on 1 January 2027.
- We take people's word for their numbers.
- Unclear goals don't get in.

## Mistakes, so they don't happen again
- 1 Jan 2027: progress shown on both dashboard and own profile. Then removed from everybody's profile when only the own one was meant. Ask when "remove this" could mean two things.
- 1 Jan 2027: cover photos never saved (the database refused the position), and a new style hid them. Test saving against the real database.
- 1 Jan 2027: video boxes went four to a row above a second set of 28, which made a long scroll. Look at the whole page, not only the part being built.
- 31 Dec 2026: a discount code was made without being discussed.
