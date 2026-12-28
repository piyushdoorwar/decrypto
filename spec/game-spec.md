# Decrypto: game spec

Status: agreed and built, 27 December 2026. The ending was redesigned the same day, after the first real games (section 8). Changed again on 28 December 2026 after two full test games with eight first-time players.

This is a fresh build. It replaces last year's code (`app.js`, `styles.css`, `index.html`, `decrypto-rooms/`), which is kept only in git history.

How to read it:

- Every requirement has an ID (`RND-04`), so we can discuss, build and test it by name.
- **(default)** marks a choice I made that you have not confirmed. Overrule any of them.
- Section 13 lists the questions still open.

## 1. The game in one minute

Two teams play on their phones. Each team has four secret words, numbered 1 to 4, that only that team can see.

Each round, one player on each team is the **clue-giver**. The game shows them a secret three-digit code such as `4-1-3`. They type one clue for each digit, hinting at the word with that number. Everyone sees the clues.

- Their teammates know the words, so they try to work out the code.
- The other team does not know the words. It tries to work out the code from the pattern of clues over the rounds.

A clue must be clear enough for your team and vague enough for the other one.

**Example.** Your words are 1 Mango, 2 Railway, 3 Moon, 4 Wedding. The code is `4-1-3`. You type "band", "summer", "tide". Your team reads 4-1-3. The other team sees only three clues, but next time a clue feels like "summer", they may guess it is a 1.

**Points.** Cracking the other team's code earns 1 point. If a team gets its own code wrong, the other team gets 1 point.

**The final.** After the last round, the teams try to name each other's four secret words, using every clue they have seen. Each word is worth 5 points. The team that is ahead goes first. Both teams always get their turn, and then the most points wins.

## 2. Decisions so far

| Topic | Decision |
|---|---|
| Rules | Words and codes are dealt by the game, and codes stay hidden from opponents. The classic ending, two interceptions or two misreads, was dropped on 27 December 2026: it stopped the game before anyone had to work out the words, which is the fun of it |
| Players | 4 to 8 per room, in two teams |
| Setting | Works in one room or on a call. Clues are always typed. No chat in the game |
| Name | Decrypto (section 12) |
| Platform | Phone browser first. No app to install |
| Sign-in | Google, for everyone, including guests who join from a link |
| Audience | Open to the public (section 11.1) |
| Language | English secret words and interface. Clues can be typed in any language |
| Hosting | Cloudflare Workers, replacing PartyKit |
| Address | `decrypto.piyushdoorwar.com`. Not on Ahaarly's domain |
| Google project | Its own project, Decrypto. The PiyushDoorwar project was ruled out because publishing it would also publish Auto Shorts, and one project shows one app name |
| Look | Entirely new, based on tambola tickets and number coins (section 10). Approved 27 December 2026 |
| Database | None. A room holds its own state and is deleted afterwards |

## 3. Words used in the game

| Term | Meaning |
|---|---|
| Secret words | A team's four words, numbered 1 to 4, fixed for the whole game |
| Code | Three digits from 1 to 4, in order. A digit can be used twice, but not three times |
| Clue-giver | The player who sees the code and writes the clues this round |
| Decode | Your guess at your own team's code |
| Crack | Your guess at the other team's code. A correct one earns 1 point. Called "intercept" in the code and in some requirements here |
| Misread | Your team got its own code wrong. The other team gets 1 point |
| The final | After the last round, each team names the other's four words, for 5 points each |
| Host | The player who runs the room. Plays like everyone else |

Teams are **Marigold** and **Indigo** (default).

## 4. Signing in

- **AUTH-01** Everyone signs in with Google, including people who join from a link.
- **AUTH-02** We ask Google only for the basic profile, and keep only an ID made from the account ID and the first name. We do not request the email address, and we do not keep the photo Google includes.
- **AUTH-03** Someone who opens an invite link while signed out returns to that same room after signing in, without entering a code.
- **AUTH-04** Google refuses sign-in inside some apps' built-in browsers. When we detect one, we show "Open in your browser" with a copy-link button. If detection misses it, the sign-in screen still offers that help.
- **AUTH-05** Players can change their display name before joining, up to 20 characters. Screens show names and no photos.
- **AUTH-06** Sign-in lasts 7 days on that browser (default). There is a sign-out option.
- **AUTH-08** The home screen shows who is signed in, with a person symbol and their name in the top corner. Tapping it says how they are signed in and offers Sign out. No photo is shown (AUTH-05).
- **AUTH-07** One Google account holds one seat. Opening the room on a second device moves the seat there, and the first device says so.

## 5. Rooms

- **ROOM-01** A signed-in player creates a room with one tap and becomes host.
- **ROOM-02** Each room has a six-character code without lookalike characters (no 0/O or 1/I/L), and a link that contains it.
- **ROOM-03** "Invite" opens the phone's share sheet, which includes WhatsApp. "Copy link" is always available as well.
- **ROOM-04** The link preview in WhatsApp shows the game's name and "Join my room". It never shows game state.
- **ROOM-05** Players can also join by typing the code. Case does not matter.
- **ROOM-06** Players choose a team in the lobby. The host can move players and shuffle the teams.
- **ROOM-07** The host can start when each team has 2 to 4 players. Uneven teams are allowed. The Start button says what is missing when it is disabled.
- **ROOM-08** A ninth person sees "This room is full". In the lobby, a player who has been gone for a minute gives up their place to a newcomer. The host never does.
- **ROOM-09** Someone who arrives during a game waits in the lobby for the next one. They see only the score and the round, because anything more could help a team.
- **ROOM-10** The host can remove a player in the lobby. A removed player cannot rejoin that room.
- **ROOM-11** If the host is disconnected for 60 seconds during a game, or 5 minutes in the lobby, the longest-present connected player becomes host. The lobby allows longer because the host is likely to be in WhatsApp, sharing the link.
- **ROOM-12** "Play again" keeps the room and teams, and deals new words.
- **ROOM-14** An invite link opens in two steps. **Before signing in**, the screen says you are invited and shows a row of eight empty seats with a moving light, and "Sign in to see how many players are in the room". It shows nothing about the room, because the server tells nothing to anyone signed out. **After signing in**, the same seats fill one by one with a person symbol for everyone who is there, with the number in words, how many practice bots there are, and whether a game is on. It says whose room it is, by the host's name, so an invited player knows they are in the right place. It shows no other names. The number keeps up to date while the screen is open. The player then checks their name and taps "Join the room". A returning player sees that their seat is waiting and can take it again. If the room has ended or the code is wrong, the screen says so at once.
- **ROOM-13** A room and everything in it is deleted 24 hours after its last activity (default). Its link then says the room has ended.

## 6. Setup

- **SET-01** The game deals four different words to each team. The eight words never overlap.
- **SET-02** A team's words are sent only to that team's phones.
- **SET-03** Words do not repeat within a room until the word list runs out.
- **SET-04** Before round 1, any player can ask for a new set for their team, once per game, if a teammate agrees (default). This helps when someone does not know a word. The requester can withdraw it and a teammate can decline. When a teammate agrees, the team sees who approved the request and each player reads the replacement set before tapping Ready again.
- **SET-05** Each player taps Ready. The game starts when everyone is ready, or when the host starts it. A request for new words that nobody has answered by then lapses, and the team keeps its words.
- **SET-06** The host picks the words in the lobby: **Mixed** (default, the full list), **Bollywood**, **Food** or **New Year**. Each themed set has at least 48 words, follows the same rules as the main list, and has clue ideas for the practice bots. Everyone in the lobby sees the choice.

### Team names and colours

- **TEAM-01** In the lobby, anyone on a team can change that team's name and colour, and the host can change either team's. Everyone sees it at once. Both are fixed once the game starts, and "Play again" keeps them.
- **TEAM-02** The colours are Marigold, Indigo, Plum, Sky and Pink. Two teams never have the same one. Red and green are left out because they mean wrong and right.
- **TEAM-03** A name has up to 14 characters, and the two teams' names must differ. A team without a name of its own is called by its colour, so a new colour brings a new name.
- **TEAM-04** The first team keeps the sun and the second keeps the moon, whatever they are called, so nothing depends on colour alone. This spec calls them Marigold and Indigo throughout.

## 7. A round

Both teams play at the same time, so nobody waits through the other team's turn.

### Step 1: Clues

- **RND-01** Each team has one clue-giver. The role rotates through the team in a fixed order, and everyone can see who is next.
- **RND-02** The clue-giver chooses their team's code. The game suggests one to start with, three different digits picked at random, and the clue-giver can change any of them or keep it. A digit can be used twice, but not three times. (Until 28 December 2026 the game dealt the code and digits never repeated. Players had no way round a word that was hard to tell from another.)
- **RND-02a** Every digit a team left out of its last code must be in its next one. After 1 1 2 the next code must have a 3 and a 4. This keeps all four words in play. A round for which the team sent no clues does not count. Both teams are told which digits a code must have, since anyone could work it out.
- **RND-03** Only the clue-giver's phone receives that code before the reveal. Not even their teammates' phones receive it.
- **RND-04** The clue-giver sees all four secret words, with those left out of the code marked, so that no clue fits a left-out word by accident. Below are the three digits, each next to its secret word, with one text box for each. Changing a digit empties its box, because the clue was for another word.
- **RND-05** A clue is a single word of at most 40 characters and must contain a letter. Hyphens and apostrophes are allowed inside words. Changed from three words on 27 December 2026, because longer clues gave too much away. The page says so as soon as a second word is typed. Joining words together to get round this is against the spirit of the game, and players enforce that themselves. Any language or script is allowed. Emojis are not (default).
- **RND-06** The game rejects a clue that:
  - contains one of the team's own secret words, ignoring case and accents
  - is too close to one of the team's own secret words, whichever number it is for (since 28 December 2026):
    - it is the beginning or end of the word, from three letters ("marine" or "sub" for Submarine), or five letters or more from anywhere in it
    - it differs from the word by one letter, where both have four or more ("cream" for Dream)
    - it begins with the same five letters ("photocopy" for Photograph), or all but one of its letters are in the word in a row, five or more ("marina" for Submarine)
  - repeats a clue that team already used in this game, including a simple plural formed by adding “s”
- **RND-07** Players enforce the rest themselves, and the help screen explains it: a clue must be about the word's meaning, not its spelling, its length or its number.
- **RND-08** Clues are shown to everyone at the same moment, once both teams have submitted. Before then, the clue-giver can review their own submitted clues and code. Submitted clues cannot be changed.

### Step 2: Guesses

- **RND-09** Each team decodes its own clues. The clue-giver cannot take part in this guess.
- **RND-10** From round 2, each team also tries to intercept the other team's code. The clue-giver can help with this one. There is no interception in round 1, because there is nothing to go on yet.
- **RND-11** Players on a team see each other's draft guess change live. The other team never sees it.
- **RND-12** A guess locks when one eligible player submits it and another confirms. A suggestion holds the numbers in place until an eligible guesser explicitly reopens the draft. The team is then told who reopened whose suggestion, and what it was. If only one eligible player is connected, that player submits alone, and the screens and the result say who was away.
- **RND-13** In a team of two, the clue-giver's partner always decodes alone.
- **RND-14** A guess is three digits, each used at most twice, entered by tapping. It can only be sent if it has the digits that code must have (RND-02a), and the screen says which. No keyboard is needed.
- **RND-15** The clue-giver can see their team's draft guess, but the screen reminds them not to react.

### Step 3: Reveal

- **RND-16** When all guesses are locked, both codes are revealed together to everyone, with who guessed what.
- **RND-17** Each clue is then filed under its number in the clue history, for both teams. The secret words themselves stay hidden.
- **RND-18** Players tap Done reading after seeing the result. Someone who has finished sees that they are done, in words and not as a button. The host sees who is still reading and can continue once the other connected players are ready. If someone is still reading after a minute, the host can confirm that they want to continue without them.

### Timers

- **TIME-01** The host chooses the time for each step in the lobby: off, 1, 2 or 3 minutes. It starts at 2 minutes (default).
- **TIME-02** When time runs out, nothing is lost automatically. A line under the clock says so, says who everyone is waiting for, tells whoever is late that they can still finish and what it costs if the host moves on, and tells the host when they can move on.
- **TIME-03** One minute after time runs out, the host can skip the wait. A missing set of clues or a missing decode counts as a misread. A missing intercept is simply a miss.
- **TIME-04** With the timer off, the host can skip after 3 minutes in a step (default).

## 8. Scoring and the end

- **END-01** Cracking the other team's code earns 1 point.
- **END-02** When a team misreads its own code, the other team earns 1 point. A correct decode scores nothing.
- **END-03** Both can happen on the same code, which then earns the other team 2 points.
- **END-04** The host chooses 3, 4, 5 or 6 rounds in the lobby. It starts at 4. Every round is played; nothing ends the game early except the host.
- **END-05** Then comes the final. The team with more points goes first. If they are level, the game picks at random. The screen says which of the two it was.
- **END-06** The team whose turn it is names the other team's four words together: everyone on the team sees and can change the same four boxes, and it is sent when one player suggests it and a teammate confirms (as RND-12). An empty box is allowed. Only one player at a time can write in a box: while someone is writing, the others see their name on it and cannot change it. Someone who stops for 8 seconds, leaves the box or drops out frees it. Each box shows who wrote what is in it. Private notes fill only empty boxes. The other team sees that they are guessing, but not what they write.
- **END-07** Each correct word earns 5 points. Exact answers count by themselves, ignoring case, accents, spaces and a plural "s", and so does one wrong letter in a word of seven or more. The team that owns the words may accept other answers too, but cannot reject one the game accepted. If there is nothing to decide, this step is skipped.
- **END-08** The result of the turn is shown to everyone, with the same reading check as a round reveal (RND-18). The other team then always takes its turn, even if the first team named all four words, and then the most points wins. (Until 28 December 2026, naming all four in the first turn won at once. In both test games the second team never got to play the final, once after a random pick at level points.) If the points are level, the team that named more words wins. If that is level too, it is a draw.
- **END-08a** The real words are shown only when the game is over. If the host skips a turn, whatever is in the boxes counts. If the host skips the owners' check, only the answers the game accepted count.
- **END-09** The final screen shows the winner and why, how each team's points add up from the rounds and the words, both teams' words, and every code and clue by round.
- **END-10** It also gives up to four awards, worked out from the game: **Code-cracker** (chose the numbers for the most correct intercepts), **Clearest clues** (most codes their team decoded and nobody intercepted, not counting round 1, when nobody could try), **Most confusing clue** (their own team got that number wrong) and **Most often cracked** (codes intercepted most often). The recap credits both the player who chose the numbers and the teammate who confirmed. An award is left out if nobody earned it or more than two people tie.
- **END-11** "Share the result" makes a picture with the winner, the score and both teams' words, and opens the phone's share sheet, which includes WhatsApp. Where that is not possible the picture is downloaded, and the screen says so. It is drawn on the phone, sent nowhere by us, and shows no players' names.

Worked examples for testing:

| | Points from rounds | First to guess | Named | Result |
|---|---|---|---|---|
| A | Marigold 2, Indigo 1 | Marigold | Marigold 4, Indigo 4 | Marigold wins, 22 to 21 |
| B | Marigold 2, Indigo 1 | Marigold | Marigold 1, Indigo 2 | Indigo wins, 11 to 7 |
| C | Marigold 3, Indigo 0 | Marigold | Marigold 2, Indigo 2 | Marigold wins, 13 to 10 |
| D | Marigold 0, Indigo 5 | Indigo | Indigo 0, Marigold 1 | Level at 5, and Marigold wins by naming more words |
| E | Marigold 1, Indigo 1 | Random | One each | Draw, 6 to 6 |
| F | Marigold 1, Indigo 2 | Indigo | Indigo 4, Marigold 0 | Indigo wins, 22 to 1, after Marigold's turn |

## 9. When phones drop out

- **NET-01** A phone that locks, changes network or reloads returns to the same seat and the same step, without signing in again.
- **NET-07** The browser remembers the last room its player was in. The home screen then offers "Go back to room ABC234" as its main button, and opening that room's link goes straight in. This is not offered once the room has ended, the player was removed, or they left where no seat is kept for them. Someone who left during a game gets the offer, but the link asks before joining again. Signing out forgets the room.
- **NET-02** Text the player was typing survives a reload.
- **NET-03** Everyone can see who is disconnected.
- **NET-04** If a clue-giver is gone for 60 seconds before submitting, the host can pass the role to a teammate. The game deals a new code, because the first one has been seen.
- **NET-05** If a team has fewer than two players for 30 seconds, the game and its timer pause. The 30 seconds stop a briefly locked phone from pausing everyone. The host can wait, or end the game with no winner.
- **NET-06** A player who leaves on purpose is asked to confirm. Their seat stays open for them until the game ends. During live play the app also asks for confirmation when the browser Back button would leave the room.

## 10. Interface

Designed for a phone held upright, from 360 pixels wide. Larger screens show the same layout, centred. Nothing from last year's interface is reused.

### 10.1 The idea: a tambola night

The look comes from tambola (housie): printed tickets, bold numbers and round number coins. It suits a number-guessing game, a New Year party and an Indian living room, and most players already know it.

Three objects make up the whole interface:

| Object | What it stands for | Where it appears |
|---|---|---|
| **Coin** | A digit, 1 to 4. Round, with a large number | Codes, guesses, word numbers |
| **Ticket** | Something printed and shared. White, with ruled cells | Your words, the clues, the clue history |
| **Table** | The surface everything sits on. One flat colour | The background of every screen |

- **LOOK-01** The table colour says **whose code you are dealing with**. Marigold for Marigold's code, indigo for Indigo's. When you move from Decode to Intercept, the whole screen changes to the other team's colour. Nobody should have to read a label to know which guess they are making.
- **LOOK-02** Before teams are chosen, and on shared screens such as Reveal, the table is Mist.
- **LOOK-03** A digit is always a coin, and a coin is always a digit. Coins are used for nothing else. Coins are the team's colour on tickets and Mist, and white on a coloured table so that they stand out.

### 10.2 Colour

| Name | Value | Use |
|---|---|---|
| Marigold | `#F7A81B` | Marigold's table and coins. Ink text on top |
| Indigo | `#2B3A9B` | Indigo's table and coins. White text on top |
| Ink | `#17152B` | Text, ruled lines, the main button |
| Ticket white | `#FFFFFF` | Tickets, and the main button on indigo |
| Mist | `#EDEEF3` | Neutral table |
| Soft ink | `#5A5870` | Secondary text on white or Mist only |
| Right | `#17693F` | Correct result, always with a word |
| Wrong | `#B3261E` | Misread, always with a word |

- **LOOK-20** The game's icon is a keyhole split down the middle, half on marigold and half on indigo: one secret, two teams. It is not a coin (LOOK-03). It is the browser and app icon, and sits beside the name on the home screen.
- **LOOK-22** Someone who opens the game signed out first sees a short opening, like the start of a film: number coins turn over in the dark, the two halves of the keyhole slide in and lock together, the name is decoded letter by letter, and the view passes through the keyhole into the game. It lasts under 4 seconds, a tap skips it, and it plays once per visit. It is not shown to anyone signed in, to someone coming back from Google, or where reduced motion is set. Browsers allow no sound before the first tap, so it is silent.
- **LOOK-04** These are the only colours. Every text pairing above has been calculated at 5.9 to 1 or better, over the 4.5 to 1 accessibility minimum. Marigold text on white is not allowed, because it measures only 2 to 1.
- **LOOK-21** Teams may also choose (TEAM-02) Plum `#7A2673` with white text, Sky `#7CC8F2` with ink text, or Pink `#F59ABF` with ink text. Each team's table, coins and ticket stub take its colour. The same accessibility minimum applies and is tested.
- **LOOK-05** Colours are flat. One theme only, with no separate dark mode in the first version (default).
- **LOOK-06** Marigold also carries a sun symbol and Indigo a moon, wherever a team is named.

### 10.3 Type

- **LOOK-07** One family throughout: **Anek**, by Ek Type, which covers Latin and Devanagari, so an English and a Hindi clue look like they belong together. Other scripts use the phone's own font. The font files are served from our own site. The Hindi file has weights but no narrow width, because the full one is 722 KB instead of 254 KB; phones load it only when Hindi appears.
- **LOOK-08** Five sizes only:

| Use | Size | Style |
|---|---|---|
| Coin digits in a code | 40 px | Extra bold, wide |
| Screen instruction | 28 px | Bold |
| Secret words and clues | 22 px | Semibold, narrow, so long words fit |
| Body text, inputs, buttons | 17 px | Regular or semibold |
| Labels | 14 px | Medium. Nothing is smaller than this |

- **LOOK-09** Text respects the phone's larger-text setting up to 200% without being cut off. When there is no room for two columns, words and clues go one to a row.

### 10.4 Shape and spacing

- **LOOK-10** Tickets have 4 px corners, ruled lines 1.5 px thick and one torn, perforated edge. They have no shadow. Coins are circles. Buttons have 8 px corners.
- **LOOK-11** Spacing uses steps of 4, 8, 16, 24 and 40 px only. Screen edges are 16 px.
- **LOOK-12** A ticket never sits inside another ticket or box. Sections are separated by space or a ruled line.

### 10.5 Things we will not do

This is the check against the generic look of last year's version, whose stylesheet has 28 shadow rules, six corner sizes and emojis for headings. A screen with any of these fails review:

- Gradients, glows, blurred glass or neon
- Emojis as icons or headings. The one exception is players' own reactions (UI-24)
- Boxes inside boxes, or a row of identical rounded cards
- Pill badges for information that could be plain text
- Everything centred, or everything the same size
- A welcome screen made of a slogan and three feature boxes
- Decoration that is not a coin, a ticket, the sun or the moon
- Filler text such as "Outsmart your opponents in this strategic game"

### 10.6 Screens

| Screen | What it is for | Main button |
|---|---|---|
| Welcome | The name, one line about the game, and a real example ticket | Sign in with Google |
| Home | Create a room, or enter a code | Create a room |
| Lobby | Two tickets, one per team, filling with names as people join | Invite, then Start for the host |
| Your words | The team's ticket of four words | Ready |
| Give clues | The code and three text boxes. Clue-giver only | Send clues |
| Waiting | Who is still busy, with the clue history to study | None |
| Guess | Decode, then Intercept, one per screen | Lock guess, or Confirm |
| Reveal | Both codes, who was right, the new score | Next round, for the host |
| Result | The winner, all the words, the full history | Play again, for the host |
| How to play | Section 1, one picture per step. Always one tap away | Got it |

- **UI-01** The main action stays within thumb reach at the bottom, above the game tabs when present. On a computer or tablet, the screens before a room keep their parts together in the middle instead of spreading them over the height of the window, and questions open in the middle. A link alone under a wide button is centred.
- **UI-02** A thin top bar shows the round or final stage and both scores. The screen instruction below it says what to do now.
- **UI-03** During play and reveals, three tabs are always available: **Play**, **Clues** and **Help**. Help holds How to play, who is in the room, leaving, and the host's controls.
- **UI-04** Each player has private notes for guessing the other team's four words. They stay on that phone and save as the player types. Help and Clues stay open when a step changes, except when a result arrives, which brings everyone back to Play (UI-21). The Play tab tells the player when they need to act. Once the game is over, the Clues tab shows the other team's real words next to the player's guesses.
- **UI-05** A "Hide words" button covers the secret words, for when people sit side by side.
- **UI-06** The on-screen keyboard never covers the box being typed in or the main button.
- **UI-07** No sideways scrolling of the page. Buttons and coins are at least 48 px. Text inputs do not trigger zoom on iPhones.
- **UI-08** Teams and results never depend on colour alone.
- **UI-09** The screen stays awake during a game, where the browser allows it.
- **UI-10** Works in current Chrome on Android and Safari on iPhone.
- **UI-30** What a player must know now is never out of view. A line just above the main button, which does not scroll, says what is happening: whose suggestion is waiting for whom, who is choosing, who the game is waiting for. A refused move is explained there too.
- **UI-31** A button that changes its meaning by itself, such as "Suggest this" turning into "Confirm", cannot be pressed for the first second. Confirm always has "Change it" beside it.
- **UI-32** On a phone as small as 320 by 568 pixels, the clues being guessed stay in view while the numbers are chosen. Where more lies below the fold on a screen that has to be read, it says "More below".
- **UI-33** On a computer, the number keys place coins and Backspace takes the last one back, and Enter in the last box sends the clues.
- **UI-34** The rules open at the top, and stay open if the game starts while someone is reading them.
- **UI-35** A secret word or clue is never broken across lines. It gets smaller instead.
- **UI-36** Everything is in plain words for people whose first language is not English: short sentences, no idioms.
- **UI-11** Works with a screen reader. Coins are read as numbers, and a change of step is announced.

### 10.7 The four screens that matter most

The sketches show order and emphasis, not final artwork.

**Give clues** (the team's own colour)

```
 Round 3        Sun 1 : 0 Moon
 ------------------------------
 Give a clue for each word

 (4)  WEDDING
      [ band                 ]
 (1)  MANGO
      [ summer               ]
 (3)  MOON
      [                      ]

 1:32 left          Hide words
 [         Send clues         ]
```

- **UI-12a** Tapping a row's coin opens the four numbers with their words, to choose another. One that is already used twice cannot be chosen.
- **UI-12** The three rows are in code order, so the clue-giver never has to match numbers to words. The keyboard's Next key moves down the boxes.
- **UI-13** Under each box, the clues already used for that word are listed. This prevents repeats and shows what the other team has seen.
- **UI-14** A rejected clue is explained under its own box, and the other boxes keep their text.

**Guess** (the colour of the team whose code it is)

```
 Round 3        Sun 1 : 0 Moon
 ------------------------------
 Which numbers did Asha mean?

 band            ( 4 )
 summer          ( 1 )
 tide            (   )

 (1) Mango     (2) Railway
 (3) Moon      (4) Wedding

 Ravi suggests 4 1 3
 [          Confirm           ]
```

- **UI-15** Tap a coin and it fills the next empty space. Tap a filled space to clear it. A coin fades once it has been used twice.
- **UI-15a** Coins can also be dragged. Drop one anywhere on a clue's column to place it, on a filled space to replace what is there, or from one space to another to swap them. A coin dropped elsewhere goes back. Tapping always does everything dragging can, for people who cannot drag.
- **UI-16** In Decode, the coins show your secret words. In Intercept, they show the other team's past clues under each number, because the words are unknown.
- **UI-17** A teammate's draft appears as it changes, with their name.

**Clues** (tab)

```
 [ Moon's clues ]  Sun's clues
 +-------------+-------------+
 | 1           | 2           |
 | river       | loud        |
 | bank        | drum        |
 +-------------+-------------+
 | 3           | 4           |
 | cold        | king        |
 | peak        | --          |
 +-------------+-------------+
 My guess for 1: [ Ganga     ]
```

- **UI-18** It opens on the other team, since that is who you are trying to read. All four numbers fit on one screen up to round 5, and the page then scrolls down.
- **UI-19** Each clue has its round number in small type. Tapping a round shows that round's full code.

**Reveal** (Mist)

- **UI-20** The reveal is the exciting moment, so it gets the longest animation. The three coins of a code turn over one at a time, then the result appears as a word: **Decoded**, **Misread** or **Intercepted**. Then the second code follows. The whole sequence takes under 6 seconds. Players can tap **Skip animation** on their own phone. Returning to a reveal from another tab shows the settled result without replaying the animation.
- **UI-21** All phones start the reveal together, so people in one room react together. A player on Clues or Help is brought back to Play for it, and their notes are kept. The same happens for the word results in the final and for the end of the game.
- **UI-23** Every guess gets its own line under the code: the team, a verdict in a word with a tick or a cross, and the three numbers they chose. The verdicts are **Decoded** or **Misread** for a team's own code, and **Intercepted** or **Not intercepted** for the other team's. Right is green. Wrong is red, and each number that missed is solid red while the ones that were right are only outlined, so nobody has to compare codes in their head and nothing depends on colour alone. A missing guess says so in words.
- **UI-25** Whenever a player has nothing left to do in a step, the screen shows a ticket listing what everyone is waiting for: each person or team, what they are doing, and a tick once it is done. Whoever is still busy has moving dots, and someone who has dropped out is marked Away. Progress never shows the other team's numbers (RND-11).
- **UI-26** In the lobby, everything lines up with the two tickets. Below them come two equal buttons, "Add a practice bot" and "Shuffle teams", then the settings, then the main button with "Invite more players" as a full-width second button.
- **UI-27** The reveal says who did what. It opens with one sentence for the round, such as "Marigold intercepted Indigo's code" or "Nobody scored". Each guess names the people behind it, meaning whoever chose the numbers and whoever confirmed them, and says what it changed: an interception, a misread or nothing. The headline waits for the coins, so it spoils nothing.
- **UI-28** The same people and results are listed for every past round, when a round is opened under Clues and on the final screen.
- **UI-29** Every step explains itself. A label under the top bar shows the current step. The Play, Clues and Help tabs stay in reach at the bottom of the phone. The first screen of a game says in three lines how it is won. The final says who goes and why, what a word is worth, and that small spelling mistakes count as right.
- **UI-24** After the coins have turned, and on the final screen, each player can tap one of six reactions: 😂 👏 🤯 🔥 😭 🤦. It appears with the player’s name in a strip below the result for about two seconds. Reactions are not stored, and one player can send at most three a second.

### 10.8 Motion and sound

- **LOOK-13** The game should feel alive, and motion always answers something that happened. Small moves take 150 to 400 milliseconds: a coin pops into its space, a name lands on a ticket, a new step rises in, the score bumps, a refused move shakes.
- **LOOK-14** With reduced motion turned on, nothing slides, shakes, falls or turns. Every message those movements carry is also in words or colour.
- **LOOK-15** Sounds are on at first, with a switch in the lobby and under Help that each phone remembers. They are made in the browser, so there is nothing to download. Phones that support it also vibrate for "your turn", the reveal and the last seconds.

| Moment | Sound | Motion |
|---|---|---|
| A player joins | A soft pop | The name lands on the ticket |
| Your turn | Two rising notes | The new step rises in |
| A coin is placed or cleared | A clink, higher or lower | The coin pops into its space |
| A teammate suggests a guess | A short question | The button nudges once |
| A guess locks | A firm click | |
| A move is refused | A dull thud | The message shakes |
| Last 10 seconds | A tick each second, quicker in the last 5 | The time turns red and shakes |
| A coin turns in the reveal | A clink for each | The coin turns over |
| Decoded, Misread, Intercepted | Rising, falling, and a drum | Intercepted lands like a stamp |
| The result | A fanfare for the winners, a gentle fall for the others | The winning team's coins rain down behind the words, once |

- **LOOK-19** Time runs out in three stages. A line under the top bar shrinks throughout. With 30 seconds left the time turns bold. With 10 seconds left the line and the time turn red, and the time shakes. Ticking and vibration are only for players who still have something to do, so a room full of phones does not tick at people who have finished.

### 10.9 Wording

- **LOOK-16** Plain, short and friendly. Buttons say what happens: "Send clues", not "Submit". The same action keeps the same name everywhere.
- **LOOK-17** Waiting messages name people: "Waiting for Ravi and Meera", never "Waiting for players".
- **LOOK-18** Errors say what to do next: "That clue contains your word Mango. Try another." No apologies and no error codes.

### 10.10 How we approve it

1. Mockups (in `mockups/index.html`, approved 27 December 2026) of Lobby, Give clues, Guess and Reveal, at real phone size and with realistic names and words. They are the reference for every other screen.
2. Each finished screen is checked at 360 px and 430 px wide, with the keyboard open, with 200% text and with long names and clues.
3. **The glance test:** someone who has not played looks at a Guess screen for five seconds, then says whose code it is and what to do. If they cannot, the screen is redone.

## 11. How it is built

```
Phone browser
   |  page, sign-in, live connection
   v
Cloudflare Worker  ------>  Google sign-in
   |
   v
One room object per room (Cloudflare Durable Object)
   players, words, codes, clues, score
```

- **TECH-01** One Cloudflare Worker serves the pages, handles sign-in and passes live connections to rooms.
- **TECH-02** Each room is one Durable Object. It is the only authority on the rules. Phones send actions, and the room decides.
- **TECH-03** There is no separate database, but the room does save its state in its own built-in storage. Cloudflare clears a room from memory after a few quiet seconds, so without this a game would vanish while people are thinking. ROOM-13 deletes it.
- **TECH-04** Each phone is sent only what that player may see. Hidden codes and words are never sent and merely hidden on screen.
- **TECH-05** Every action is checked for the right player, step and format. Repeated taps have no extra effect.
- **TECH-06** The game rules are plain code, separate from Cloudflare and the interface, so they can be tested on their own.
- **TECH-07** It should fit Cloudflare's free plan. That plan has daily limits, and a room can fail once they are reached. Live drafts (RND-11) are sent sparingly for that reason.
- **TECH-08** A test sign-in lets one person play as several players on their own computer. It must not exist in the live version.
- **TECH-09** Logs never contain names, words, codes or clues. Cloudflare's log of every request is off, because it records IP addresses, room links and the name passed to a room. Only errors are logged, for up to 7 days. Found and fixed on 27 December 2026: the test version had been logging requests.

- **TECH-17** Every push is tested on GitHub: types, rules, rooms, sign-in, and whole games played with Playwright in Chrome. A push to `main` is published only when all of them pass, so nothing reaches players untested.
- **TECH-14** The screens are built with React and Vite. React changes only the parts of a screen that differ, so an update from another player never disturbs what someone is typing (NET-02).
- **TECH-15** Before the room closes a connection, it sends a message saying why. Browsers can be slow to report a close, so the page acts on the message. A phone that has been silent for a minute is treated as gone.
- **TECH-16** Other players see an ID made from the Google account ID, never the account ID itself.

**Privacy.** We hold an ID made from the Google account ID and the name in the room until it is deleted, plus a sign-in cookie. There is no tracking and no history of past games. Cloudflare keeps recovery copies of a room's storage for up to 30 days after it is deleted, and we do not use them. The privacy page (PUB-03) says all of this.

### 11.1 Open to the public

Anyone with a Google account can create a room. Rooms themselves stay private: there is no public room list and no playing with strangers, so people only meet through a link or code.

- **PUB-01** The Google sign-in is published for everyone. In Google's testing mode, only a limited list of people is supported.
- **PUB-02** Google shows the game's name on the sign-in screen only after checking the brand, which requires proof that we own the domain. The public version therefore needs a domain you own. This check is outside our control, so it is started early.
- **PUB-03** The site has a public home page, a privacy page at `/privacy` and short terms at `/terms`, all readable without signing in. The two pages are plain HTML that needs no script, so Google's reviewers and any browser can read them.
- **PUB-10** The welcome and home screens link to both pages. Each page links to the other and back to the game.
- **PUB-11** The privacy page describes what the code does and nothing else. Any change to what we collect, store, log or share updates that page, and its date, in the same change.
- **PUB-12** The terms are short and in plain words: who runs the game, fair play, no promises about a free game, no connection with the board game, and Indian law. Players under 18 are asked to check with a parent or guardian.
- **PUB-04** Limits stop abuse (default): 10 new rooms and 20 wrong room codes an hour per account, and 80 messages in 10 seconds from one phone. A phone that passes the last limit is disconnected but can go straight back in.
- **PUB-05** The host can also remove a player during a game, not only in the lobby. NET-04 and NET-05 then apply.
- **PUB-06** Names and clues are always shown as plain text, so nobody can insert links or code.
- **PUB-07** `decrypto@piyushdoorwar.com` is on the home and privacy pages, for reporting a problem.
- **PUB-08** If Cloudflare's free daily limit is reached, players see "Decrypto is full for today" instead of a broken game. You are alerted well before that, and decide whether to pay for more.
- **PUB-09** New versions are not released during a likely busy time, such as New Year's Eve evening.

### 11.2 What we reuse from Ahaarly

The patterns, not the code: Ahaarly's sign-in runs on .NET and Android, and this is a web page on a Worker.

- **TECH-10** Sign-in follows Ahaarly's GA-01: Google gives the browser an ID token, and the Worker checks its signature, issuer, audience, expiry and a nonce tied to the browser that started. Google posts the token straight to the Worker, so it never appears in an address or in page code. A sign-in must finish within 15 minutes. This needs a public client ID only, with no Google client secret to store.
- **TECH-11** After sign-in the Worker sets its own signed, HTTP-only cookie. The key that signs it is a Cloudflare secret, generated for this project and never put in the repository.
- **TECH-12** The Worker is set up like Ahaarly's telemetry Worker: a `cloudflare.config.ts` file, Cloudflare's `cf` tool, and tests that run without publishing.
- **TECH-13** Decrypto has its own Google client ID, Worker and secrets. It shares no user data with Ahaarly.

### 11.3 Setup steps for the owner

1. Done, 27 December 2026: the address is `decrypto.piyushdoorwar.com`. The domain is already on Cloudflare and the name is unused, so it was connected when the test version was published on the same day.
2. Client created, 27 December 2026, in the Decrypto Google project. The client ID is `488695285776-tgucknt76t798i1ok0s7jnas0ssjtkb2.apps.googleusercontent.com`, which is public by design. It is a Web application with these settings, to be confirmed by the first test sign-in:
   - JavaScript origins: `https://decrypto.piyushdoorwar.com`, `http://localhost`, `http://localhost:8787`
   - Redirect addresses: `https://decrypto.piyushdoorwar.com/auth/google`, `http://localhost:8787/auth/google`
3. The audience is External and stays on Testing for now, with players of the trial game added as test users. Publish it once the home and privacy pages (PUB-03) are live, then ask for the brand check (PUB-02).
4. Done, 27 December 2026: the public contact address is `decrypto@piyushdoorwar.com`, forwarded by Cloudflare Email Routing.

### 11.4 Practice bots

These let one person try the game without gathering three others. They are for the test version. A setting turns them off, and they are off at the public opening unless we decide otherwise.

- **BOT-01** In the lobby, the host can add a bot, up to the room's limit of eight. Bots are named and marked "Bot", and can be moved or removed like anyone else.
- **BOT-02** Bots get ready, agree to new words, give real clues from our own list, and make their guesses a couple of seconds at a time.
- **BOT-03** A bot never decides for a person. When a person on its team can guess, it waits for their suggestion and confirms it.
- **BOT-04** Bots do not understand clues. When only bots are guessing, they decode correctly about 85% of the time and intercept about 15% of the time.
- **BOT-05** A bot is never host, and bots stop when no person is connected.

### 11.5 Installing it as an app

- **APP-01** The game can be added to a phone's home screen, with its own icon and name, and opens full screen without the browser's bars.
- **APP-02** The home screen offers "Install the app" where the browser allows it. On iPhones and iPads, where a page cannot ask, it shows the steps in Safari's Share menu. Once installed, the offer is gone.
- **APP-03** Playing needs the internet, installed or not. Nothing is stored for offline use, so an installed game is never an old version (TECH-17).
- **APP-04** Installing is optional. Invite links keep working in the browser, and someone in the installed app can type the room code instead.

## 12. Name and wording

The game is called **Decrypto**.

Decrypto is also the name of a published board game. That is a small concern for a game among friends, but the game is opening to the public, so the trademark risk is real: the publisher could ask for the name to be changed or the site taken down. To keep a change cheap, the name is set in one place in the code. Whether to launch publicly under this name is Q7.

The wording, artwork and word list are our own. Nothing is copied from the original's rulebook or cards.

**Word list.** At least 200 words that we write ourselves (default): common, concrete, suitable for all ages and familiar in India. English only. Last year's 36 words would repeat after four games.

## 13. Open questions

| # | Question | Assumed for now |
|---|---|---|
| Q7 | Launch publicly as Decrypto and accept the trademark risk, or use another name in public? | Decrypto |

## 14. For New Year

Target: ready to play on 31 December 2026, with a full trial game on real phones on 30 December.

**In the first version:** sections 4 to 11, except the items below.

**Can wait if time is short:**

- Swapping the dealt words (SET-04)
- Private notes (UI-04)
- Moving a seat between devices (AUTH-07). The second device would be refused instead

**Not planned:** in-game chat or voice, spectators, player statistics, more than two teams, and computer players beyond the practice bots of the test version.

**Test version.** Live at `decrypto.piyushdoorwar.com` since 27 December 2026, hidden from search engines. The address itself is not locked: anyone who has it can open the page. At the public opening, remove the no-search header.

**Public opening.** The trial game on 30 December decides it. If a public item in section 11.1 is not ready, such as Google's brand check, New Year's Eve is played with friends and the public opening follows when it is.

**Order of work**

1. Agree this spec.
2. Done: mockups of the four main screens approved (section 10.10).
3. Done: the rules are built and tested on their own (`src/rules.ts`).
4. Done: rooms, live connection and reconnecting (`src/worker.ts`, `src/room.ts`).
5. Done: Google sign-in and invite links (`src/google.ts`).
6. Done: all the screens (`src/app/`), played through in desktop Chrome at phone size (`play/`).
7. Trial game with at least four real phones, on Android and iPhone.
8. Public opening, once section 11.1 is complete.

**Needed from you:** the steps in section 11.3.

## 15. What was wrong last year

These come from reading the old code, and each one is covered above.

| Problem | Covered by |
|---|---|
| Help said the first to 2 interceptions wins, but the server had no interceptions and the game never ended | RND-10, END-01 to END-09 |
| Opponents were shown the code | RND-03, TECH-04 |
| Unlimited guesses at the other team's words, each adding points | END-08 |
| The same player on each team gave clues every time | RND-01 |
| The first team's chosen words were sent to the other team's phones | SET-02, TECH-04 |
| A room could never replace a player who left, so it got stuck | NET-04, NET-05 |
| No invite link, only a typed code | ROOM-02, ROOM-03 |
| The look was generic: neon on black, glows, emoji headings and boxes inside boxes | Section 10, mainly 10.5 |
| The play screen showed everything at once, with four sections for one turn | UI-01, section 10.7 |
| Any update redrew the whole page, which could wipe what you were typing | NET-02 |
