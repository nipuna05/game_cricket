# Cricket Manager

Two games in one: **Game 1 Team Manager** (pick the XI, simulate or manually control the whole match, tournaments) and **Game 2 Play as a Player** (play one player's innings and overs yourself). Both share players, rules and records.

A browser cricket game: pick your XI from current international squads, call the toss, and watch a ball-by-ball match simulation that follows real cricket rules. Stats and records are kept in your browser.

## Run it
Open `index.html` in a browser. There is no build step and no server. It works on GitHub Pages as-is.

## Features
- **Four separate categories** (teams only play inside their own category): **Men's international** (12 Test nations + 9 associate nations for ODI/T20 only + Dream XI), **Women's international** (10 nations, T20/ODI/4-day Test), **Franchise leagues** (IPL, BBL, PSL, SA20, ILT20, The Hundred teams, T20/T10), **Women's franchise leagues** (WPL, WBBL, The Hundred women: 21 teams) and **Club cricket** (13 real Sri Lankan Major League clubs, 30-over, 4-day and T20).
- **Manual or automatic play**: before a match choose whether you control batting (shot intent each ball), bowling (bowler each over plus delivery) and fielding (field settings). Anything not ticked is simulated.
- **Add any other nation or player** in *Teams & Data*.
- **Play as a player**: pick one player and play his innings and his overs yourself. A behind-the-batter view (behind the bowler when you bowl) with animated characters, a fielder radar and a scoreboard. Batting is timing-based: choose direction (arrow keys/slider) and shot (Defend, Push, Drive, Loft), then swing as the ring shrinks, so perfect timing means more boundaries and fewer wickets. Bowling: choose the delivery, aim the marker, run in and release in the green zone for accuracy. Everyone else is simulated by the engine. The Player game is **real 3D** (Three.js r149, vendored in js/vendor/): articulated players with arms, legs, helmet, pads, gloves, bat and shirt names, a floodlit stadium with stands, a 3D ball and stumps (the bails fly), and a follow camera. If the browser has no WebGL it falls back to the older 2D drawing automatically. The umpires signal four, six, out, wide, no-ball, bye, leg-bye, and circle the arm on a free-hit delivery (with a FREE HIT tag). Run-outs, stumpings and LBW go to the **third umpire**: the TV signal, a check screen (run-out / stumping frame check, LBW ball tracking with pitching / impact / wickets) and the red OUT / green NOT OUT lights before the decision. After a shot a **ball cam** follows the ball over the ground: fielders run to it, pick up and throw, catches are celebrated, run-outs hit the stumps, and the umpire signals four, six or out; bowled/LBW/stumped/wides get appeals and umpire signals. **Practice match** format: your own overs (1-50), batting / bowling / both, unlimited wickets option, not saved to records. **Play as** can be one player, or the **whole team**: you then play every batter and every over your side bowls. Works in every format including Tests. After a boundary or wicket you can watch a slow-motion replay from the opposite camera. Known left-handed batters are drawn left-handed (the data has no batting-hand field, so others default to right-handed).
- **Ground view**: a 2D ground in every live match shows the batters, bowler, keeper and fielders. Fielders move to the field you set (attacking, balanced, defensive, boundary), and each ball is animated: run-up, delivery, shot, boundaries, catches, bowled, wides and runs between the wickets. Slow/Normal/Fast sets animation speed; "Sim over" and "Auto-finish" skip it.
- **Custom overs**: pick "Custom overs…" in Play or Tournaments to set 2-50 overs a side (not for Tests). Bowler limit (20% of overs) and powerplay scale automatically, and records are kept per overs setting.
- **Formats**: T20, ODI, Test (5 days), 4-day first-class/women's Test, Club (30 overs). **T10 is available in leagues only.**
- **Sixes (6-a-side)**: 6 players a side, 5 overs, one over each (the keeper does not bowl), all out when 5 wickets fall, only 4 fielders. Available in Play Match, the Player game and Tournaments for any team; squads of 6 to 12.
- **XI selection rules**: exactly 11, a wicket-keeper, enough bowlers to cover the overs, batting order and captain.
- **Match rules**: 6 legal balls per over, wides and no-balls (re-bowled, +1 run), free hit after a no-ball, max overs per bowler, no consecutive overs, powerplay, bowled/caught/lbw/stumped/run-out, dropped catches, byes and leg byes. Ties in limited overs go to a Super Over. Tests have follow-on (200+), declarations, new ball, day stumps, draws, ties and weather time loss.
- **Tournaments**: create your own competition with any teams you choose: league (round robin + play-offs), World Cup style (2 groups, semi-finals, final), knockout cup, or a bilateral series / championship (e.g. a 3-Test series). T10 is available here. You can play your team's matches yourself or simulate everything.
- **Separate records**: every tournament keeps its own player stats, team records and scorecards in its own storage entry. They do not touch your main career records unless you tick *Also count in career records* when creating it.
- **Records by category**: click any player in *Players* to see their record per category (Career per format, and each tournament per format). In a live match, each batter and the bowler show their record for that match's category.
- **Stats and records**: career batting, bowling and fielding per format, team records, leaderboards (switchable by competition), and full saved scorecards.

## Newer features
- **Player game**: footwork with the arrow keys (Shift + left/right steers the shot), batter's-eye and bowler views, full screen, sound effects (on/off button), left-hand batters and left-arm bowlers shown and mirrored, crease markings, a ball pitching off the pitch is a no-ball, and a ball hit by the bat can never be a bye or leg-bye.
- **Third umpire / DRS**: the third umpire is used only for catch and boundary checks; DRS reviews are on request.
- **Test matches**: bowling spells (pace up to about 10 overs, spin about 20), Test-only fields, rain per day with a day-by-day table, declarations only with enough runs and time (first innings 550+), and a part-timer after a long wicketless spell.
- **Fields**: limited-overs defensive, short-area and mixed fields; the auto field changes with the play; close fielders are named (slips, gully, silly point, short leg, bat-pad...).
- **Part-timers**: in limited-overs matches the auto captain brings on a part-timer to break the batters' rhythm after an expensive over or against a set batter, and the change brings a higher mishit-wicket chance.
- **Last-4-overs plan**: asked after the 15th over, second innings only. After a wicket you see the next batter and can send in someone else. The default captain is each team's real captain.
- **Associate nations**: Netherlands, Scotland, USA, Nepal, UAE, Namibia, Oman, Canada and Papua New Guinea (ODI/T20 only).
- **A teams and Under-19 teams** for every national side. These players are **generated** (made-up names, no real data) except where a real squad has been loaded from Cricinfo (so far: India Women A) and also serve as a player pool: tick Senior / A team / Under-19 under "Your team" in Play Match and in tournament squads.
- **A-team companion**: when you create a series or league of national sides, tick "Also run the A-team matches alongside". The game makes a linked A-team tournament (India A v Australia A) with the same format and type, and plays one A-team match for every main match (the rest once the main event ends). It has its own table and records, and deleting the main tournament deletes it too.
- **Team builder** (home page or Teams & Data): build an Emerging, Rising Stars, A, invitational or club side by picking players from every team in the game.
- Match summary card, awards and a day-by-day report in the final report.

## World events and tournament squads
- **World Events** page: dated snapshot (7 Dec 2026, with source links) of recent results, ICC rankings, the World Test Championship and World Cup 2027 qualification, plus one-click set-up of the real competitions: ODI World Cup 2027, T20 World Cup, Champions Trophy, World Test Championship, women's World Cups, IPL, BBL, PSL, SA20, ILT20, The Hundred, WPL, WBBL and the Sri Lanka Major League.
- **Tournament squads**: when you pick the team you play as, you also pick its squad by the tournament's rules (ICC events exactly 15, Test events 13-18, franchise leagues 15-25, club 11-16). The squad must be able to field a valid XI, and you pick your XI from it for every match.
- Squad pools are 25-36 players per men's nation, 14-25 per women's nation, 12-25 per franchise team and 11 per club. Add more in Teams & Data.

## Notes on team strength
- **Sri Lanka** is rated mid-table and flagged *unpredictable*: bigger match-day form swings and fearless chasing, so they can beat any side (or lose to any side). About 1 match in 10 is a "hot day" when they can chase almost any target. Big chases are rarer for every other team.
- ODI and Club games now play at their own pace (fewer boundaries and wickets than T20), instead of feeling like T20.

## Data notes
- Squads come from ESPNcricinfo (read in December 2026): men's and women's international squads, latest franchise squads, and the latest playing XI of each Sri Lankan club (11 players each).
- Women's franchise squads come from the latest 2026/27 (WPL, WBBL) and 2026 (Hundred) squads on Cricinfo; batting hand for known left-handers comes from there too.
- Not included: CPL and LPL (not listed on Cricinfo's team index), the 100-ball Hundred format (Hundred teams play T20/T10).
- **Ratings are approximate game ratings (0-100) written for this game.** They are not official statistics. Players from the original list keep hand-set ratings, and newly added players get role-based defaults, so adjust them as you like.
- Career numbers in *Players* and *Records* come only from matches played in this game.

## Files
`index.html`, `css/style.css`, `js/data.js` (men's players), `js/data2.js` (women, franchise, club teams), `js/engine.js` (rules and simulation), `js/store.js` (records in localStorage), `js/ground.js` (top-down ground), `js/arcade.js` (player-view characters and timing), `js/app.js` (UI).

## Team balance
National sides are set to equal overall strength within their category (see FLATTEN in js/data2.js), so no team is the favourite and any side can beat any side.

## Squad balance and bowling/batting tactics
- **Auto-pick** takes the best keeper, the three best specialist bowlers, four best batters, two best all-rounders and a fourth bowler, always with 5+ bowling options. Batting order is by quality (a keeper or all-rounder can open), bowlers last.
- **Opening bowlers**: pick who bowls the 1st and 2nd over (or leave Auto).
- **Bowling tactics (limited overs)**: when the batting side is clearly ahead of the game (chase well ahead of the rate, or a fast first innings) the main bowlers come on early; one expensive over (even 13 in a T20) does not take a main bowler off. death specialists (Bumrah, Arshdeep, Thushara, Eshan Malinga, Pathirana, Mustafizur, Haris Rauf) are saved for the final overs, with at most one or two early. part-timers (non-specialists rated under 75) only bowl the overs the main bowlers cannot cover, in the middle overs, and a main bowler who goes for runs is still backed. Quotas are planned (T20 4 overs each, openers return later). The three best bowlers keep their last overs for the finish, and in a live chase in the last 4 overs (or the last 3 of an innings) the best specialists bowl, never part-timers, whatever their form.
- **Batting tactics**: late in the innings or after early powerplay wickets, the best of the next three batters is sent in.

## Field plans and restrictions
A "Your field plan" selector is always shown under the match controls while your team is fielding, in auto mode too; your choice stays until you change it (or the restrictions force a fallback to Balanced).

Fourteen field plans to pick from, each drawn so the fielders outside the dashed circle match its count: 2 outside (Attacking, Slips & gully, Infield ring, Balanced), 3 outside (Off-side heavy, Leg-side trap, two Spin fields, Standard), 4 outside (Defensive, Pace, Spin deep cover), 5 outside (Boundary saving, Death field, Spread field). Each shows how many fielders it keeps outside the circle. Tick "Fielding: choose field setting" to pick one at the start of every over, and change it between balls from the delivery panel.
- Powerplay (T20/ODI/custom): max 2 outside the circle.
- ODI overs 11-40: max 4. Last 10 overs, and T20/Club after the powerplay: max 5.
- Tests: no restriction. Plans that break the limit are greyed out with the reason; the AI keeps a balanced field.

## Awards
- **Every match** gets Player of the Match, Best Batter, Best Bowler, Best Fielder, Most Sixes and Most Fours (shown after the match and stored on the match).
- **Every tournament** gives Player of the Series, Best Batter, Best Bowler, Best Fielder, Most Sixes and Most Fours when it finishes.
- Awards are saved on each player's own record and shown in the player's profile (counts plus history). Friendly awards live in the career records; tournament awards live in that tournament's records.

When a fielding restriction eases while your team is fielding (powerplay ending, ODI overs 11 and 41), auto play pauses at the start of that over and offers the field choice (Continue resumes auto). Auto-finish buttons skip this pause.

When your team starts bowling (either innings), auto mode asks which bowlers open (1st and 2nd over, or Auto) before the first ball; the Auto-finish buttons ask too. In manual bowling mode you choose every over yourself.
