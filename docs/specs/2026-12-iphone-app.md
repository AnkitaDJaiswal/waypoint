# The complete Waypoint on iPhone (home-screen app)

- **Status:** Agreed (2026-12-29). Step 1 built.
- **Date:** 2026-12-29
- **Mockups:** project files `waypoint/iphone-app/round-1/` (the other pages still need mockups)

## Problem
The iPhone is always in hand; the MacBook is often asleep or in another city. The iPhone should have the complete
app and be the main place to update it. When Waypoint is opened on the MacBook, it should catch up.

## Agreed limits
No money spent, no Apple developer account, no third-party app, own iCloud account only, same look as the website.

## What the user can do when it is done
- I can open every Waypoint page from an icon on my iPhone, anywhere, even with no internet.
- I tap **Send to Mac** and save the file to iCloud Drive. The Mac picks it up when Waypoint runs there.
- I tap **Get from Mac** and pick the file to bring MacBook changes to the phone.
- I can see when I last sent, and I am reminded when it was a while ago.

## How it is built: one project, reuse first
| Part | iPhone |
|---|---|
| Screens (React) | **Same code**, with phone layouts added |
| Database structure (SQLite, Flyway files) | **Same files** |
| Requests between screens and rules (`/api/...`) | **Same shapes** |
| Rules (streaks, scores, planning) | **Written again in TypeScript**, because this Java app can't run on an iPhone |
| Test cases | **One shared set**, run against both Java and TypeScript |

Screens still do no calculations: on the Mac they ask Java, on the iPhone they ask the TypeScript rules.
A rule change has to be made in both places; the shared tests fail if the two ever differ.

## Rules for syncing
1. The file carries rows with the time each last changed, not the live database, so iCloud can't damage a database.
2. If the same thing was changed on both, the **later change wins**, item by item. Deleting is a change too: an item
   changed on one device after it was deleted on the other stays.
3. Bringing in the same file twice does no harm.
4. New items made on the two devices can never get the same number.
5. If one device has an older version of Waypoint, it asks to be updated instead of guessing.
6. The Mac makes a backup before it brings in a file.

## Safety
- The data is stored on the iPhone, on the Mac, and in the sync file in the owner's own iCloud Drive. Nowhere else.
- GitHub Pages hosts only the app's code, never data.
- Deleting the icon can delete the phone's data, so the sync file is also the phone's backup.
- Needs a new ADR: it changes "nothing leaves the computer" and "rules live only in the backend".

## Not in this version
AI buttons on the iPhone, automatic background syncing, notifications, widgets, the App Store.

## Data
New bookkeeping tables for changes sent and received, on the undo `SKIP` list.

## Build order (one or more pull requests each)
1. **Small first slice, end to end:** Daily Routines on the iPhone with the icon, offline use, Send to Mac and Get from
   Mac, using sample data. This proves the approach on the real iPhone.
2. Today (done 29 Dec 2026), My Health and Brain Dump.
3. Month Planner and Annual Goals.
4. Dashboard and Vision Board.
Each page gets phone mockups (normal and empty) before it is built.

## How we will know it works
- The shared test cases pass on both sets of rules.
- Sync tests: same item changed on both, deleted on one, same file twice, one device unused for a week.
- By hand: iPhone on Airplane Mode, update things, close and reopen, then send and compare on the Mac.

## Open questions
None.
