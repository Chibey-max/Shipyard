# Shipyard: Design Brief

Dec 6, 2026 · @Dave

## How to use this brief

Shipyard's website has 8 pages, led by a landing page. Dave designs all of them in Claude Design and locks the four core pages by Dec 9, so Patrick can start building them on Dec 10.

**In one paragraph:** Shipyard is the developer toolkit for ME Network. It lets any app check that a wallet belongs to a real, verified human (an ME ID) with one line of code, in Rust or Solidity. It also gives developers a CLI, an MCP server so AI coding agents can build on ME, an AI Doctor that fixes ME errors, and a Telegram bot that verifies group members and sends alerts. The website is the front door: it explains Shipyard, lets anyone check or get verified, runs Doctor in the browser, and hosts the docs.

**How to work with Claude Design:**

1.  Create one Design canvas called "Shipyard".

2.  Paste the **master context prompt** from the "Ready-to-paste prompts" section first. It sets the product, brand and rules once.

3.  Then paste one page prompt at a time, in priority order: Landing, Verify, Check, Doctor, then the rest.

4.  Design desktop (1440 px wide) first. Then do mobile (390 px) for Landing, Verify and Check, because ordinary users will open those on phones.

5.  Each page section below lists what must be on the page, the real data it shows, and its states. Hand those to Claude Design when a page needs changes.

## What Shipyard is and what the website must prove

The website has one job: let a judge see in under two minutes of clicking that Shipyard is real, live on ME testnet, and useful to every ME developer.

**The problem it solves.** Building on ME Network today is full of traps. The official docs list wrong crate names. MEC uses 8 decimals, not 18. Mainnet runs on unusual ports. Solidity contracts cannot read ME ID at all, because ME's EVM has no way to see it. Developers lose days before their first contract works. Shipyard removes those traps.

**The parts.** Most of Shipyard has no screen. The website is where each part becomes visible.

| Part                   | What it does                                                                                                                                         | Built by                     | Where it shows on the site                         |
|------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------|----------------------------------------------------|
| ME ID Kit for Rust     | CosmWasm contracts check a wallet's ME ID level with one call, require_me_id                                                                         | Dave                         | Landing code sample, Templates, Docs               |
| ME ID Kit for Solidity | EVM contracts gate on ME ID using signed proofs from 3 independent signers, 2 of which must agree. This is the first way Solidity apps can use ME ID | Dave                         | Verify, Live demo, Templates                       |
| CLI                    | npx create-me-app starts a project; shipyard checks, tests, deploys and verifies                                                                     | Dave and Patrick             | Landing install box, a terminal line on every page |
| MCP server             | Lets Claude Code, Cursor and other AI agents use every Shipyard tool                                                                                 | Dave and Patrick             | Landing "AI agents" path, Docs setup page          |
| Doctor                 | AI that explains any ME error and gives a fix with links to the source it used                                                                       | Dave and Patrick             | Doctor page                                        |
| Telegram bot           | ME ID Gate for groups, developer commands, and Signals alerts                                                                                        | Patrick                      | Landing section, Signals page, Docs                |
| Website                | The front door, plus Check, Verify, Doctor and Docs in the browser                                                                                   | Dave designs, Patrick builds | Everything in this brief                           |

**The hackathon.** MetaEarth Hackathon 2026: HARBOR, Developer Tools and Infrastructure track. The prize pool is 100,000 USDT with 40,000 for first place, and human judges score every team on one ranking. The submission on Dec 21 needs a demo link and a 3 to 5 minute video. The website is the demo link and most of the video.

**What every page must prove, by judging criterion:**

| Criterion      | Weight | What the design must show                                                                        |
|----------------|--------|--------------------------------------------------------------------------------------------------|
| Technical      | 30%    | Live data and real transaction hashes that open in the ME explorer. Nothing mocked.              |
| ME application | 25%    | ME ID, MEC and the ME Hub on every key screen, on the real testnet                               |
| Value          | 20%    | Live usage counters, and tools any ME developer can use today without signing up                 |
| Innovation     | 15%    | AI agents building on ME through MCP, an AI Doctor, and ME ID inside Solidity for the first time |
| UX             | 10%    | Verify finished in under 60 seconds, and a clear state for every step and error                  |

## ME Network basics for the designer

Five things appear on almost every screen: the ME ID, its verification level, the two address formats, MEC, and the testnet. Design one clear visual for each and reuse it everywhere.

| Term                | Plain meaning                                                                                                                           | How to show it                                                                    |
|---------------------|-----------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|
| ME Network          | A Cosmos-based blockchain by Meta Earth. The ME Hub is its main chain                                                                   | A network pill: green dot + "ME testnet"                                          |
| ME ID               | ME's on-chain identity. It proves a wallet belongs to a real person who passed a face check in the ME Pass app. It lives on the ME Hub  | The hero object of the brand: a stamp or seal on a wallet                         |
| DID                 | The ME ID's identifier, a long string                                                                                                   | Monospace, shortened in the middle, with a copy button                            |
| Verification level  | None, Level 1 "Real person" (face check), Level 2 "Advanced" (ID document). The chain has levels up to 5, but testnet only uses 1 and 2 | A level badge: grey "Unverified", accent "L1 Real person", stronger "L2 Advanced" |
| Status              | An ME ID is Active or Inactive                                                                                                          | A dot + word                                                                      |
| Sub-account         | A wallet linked under someone's main ME ID                                                                                              | A "Linked to" row that points to the main wallet                                  |
| Two address formats | The same wallet written two ways: me1... (used by ME Pass and Keplr) and 0x... (used by MetaMask). They are the same account            | Show both stacked, with a swap icon between them                                  |
| MEC                 | ME's coin. It has 8 decimals. Testnet MEC is free from the faucet, once per wallet per 24 hours                                         | Amounts like "0.0001 MEC", always with a "testnet" tag on testnet                 |
| Fixed deposit       | MEC locked in ME staking for a set time. Apps can require one as a bond                                                                 | An optional row on Check: amount + unlock date                                    |
| ME Pass             | ME's phone app for the wallet and face verification                                                                                     | Text only, e.g. "I use ME Pass"                                                   |
| Testnet IDs         | Chain mechain_400-1, EVM chain ID 400                                                                                                   | Footer and network pill tooltip                                                   |
| Explorer            | ME's testnet block explorer                                                                                                             | Every hash and address opens there, with an external-link icon                    |

Use ME's name in text, but do not redraw ME's logo. A plain text badge, "Built for ME Network", is enough.

For mockups, use obviously sample values such as me1q7x...k3d9, 0x4f2a...91c0 and DID 7f3e...a21b, and swap in real testnet values before the demo.

## Who uses the site

Six kinds of visitor use the site. Judges and ordinary ME users decide how polished and simple it must be; developers decide how deep it goes.

| Visitor                  | Arrives from                           | Wants                                                             | Main pages                               | Must feel                                        |
|--------------------------|----------------------------------------|-------------------------------------------------------------------|------------------------------------------|--------------------------------------------------|
| Judge                    | The submission link or the video       | Understand Shipyard fast and see that it really works             | Landing, Verify, Live demo, Doctor       | "This is real, finished and polished"            |
| ME developer (Rust)      | ME Discord, X, ME docs                 | Add ME ID checks to a CosmWasm contract without hitting the traps | Landing, Docs, Templates, Check, Doctor  | "This saves me days"                             |
| EVM developer (Solidity) | Same                                   | Use ME ID from Solidity, which was impossible before              | Verify (developer view), Templates, Docs | "I can finally do this"                          |
| AI agent builder         | Uses Claude Code or Cursor             | Connect the MCP server and let the agent build on ME              | Landing AI path, Docs MCP setup          | "Two lines and my agent knows ME"                |
| Ordinary ME user         | A link from an app or a Telegram group | Get verified once, then go back to that app                       | Verify, Check                            | Simple, safe, done in a minute, works on a phone |
| Telegram group admin     | The bot, or a friend's group           | Let only real people into the group, and get alerts               | Landing bot section, Docs, Signals       | "My group is protected from bots"                |

### Verify serves both users and developers

Verify is one page with two views:

- **User view (default).** A short, friendly flow: connect a wallet, prove you own it, get your ME ID proof recorded on-chain. No code and no jargon. This is what an ordinary person sees when an app sends them to Shipyard.

- **Developer view (a toggle).** The same flow, with the raw data revealed beside each step: the signed proof, the two signer signatures, the registry transaction, and the one line of Solidity that reads it. A developer can test their own wallet and see exactly what their contract will receive.

The toggle keeps the user view clean while still showing judges the technical depth behind it.

## Visual direction

Shipyard should look like a real shipyard at night in a harbor, drawn with the precision of a ship's blueprint. That fits the product name and the HARBOR hackathon theme, the same way Sortes carried the Athenian kleroterion through every screen.

### The story

Ships are built on a slipway, inspected, certified and launched. Shipyard does the same for ME apps: scaffold, build, check, verify, deploy. Use this mapping everywhere:

| Shipyard step                     | Shipyard metaphor               | Where it shows                     |
|-----------------------------------|---------------------------------|------------------------------------|
| create-me-app scaffolds a project | Laying the keel                 | Hero beat 1, Templates             |
| Kits add ME ID checks             | Frames and hull plates go on    | Hero beat 2, Docs                  |
| Doctor fixes errors               | The inspector on the dock       | Hero beat 3, Doctor page           |
| ME ID proof                       | The ship's certificate and seal | Hero beat 4, Verify result card    |
| Deploy to testnet                 | Launch into the harbor          | Hero beat 5, deploy success states |
| Telegram Signals                  | The harbor radio                | Bot section, Signals page          |

The ME ID proof is drawn as a **certificate with a seal**, like a ship's classification certificate. That card is the signature object of the brand: it appears on Verify, Check, the demo and the landing hero.

### Dave's standard, applied

These carry over from Sortes and Dave's other work:

- A scroll-driven 3D hero (see the Landing page spec), with a step rail and a skip button

- A floating, rounded nav that hides when you scroll down and slides back when you scroll up. No sticky bar.

- A light and dark theme toggle. Dark is the default here, a night harbor.

- One accent colour only, flat surfaces, no gradients

- Every page in light and dark, with every state and error designed, at phone, tablet and desktop widths

### Colour

| Token                            | Dark (default)                            | Light                                     |
|----------------------------------|-------------------------------------------|-------------------------------------------|
| Background                       | \#0A1020 night navy                       | \#F2F0EA dock paper                       |
| Surface                          | \#111A2E                                  | \#FBFAF6                                  |
| Raised surface                   | \#18233A                                  | \#EDEAE1                                  |
| Text                             | \#EEF2F7                                  | \#0B1426 navy ink                         |
| Muted text                       | \#9AA7BB                                  | \#586174                                  |
| Lines                            | white at 8%                               | navy at 10%                               |
| Accent                           | \#FF6A2B signal orange                    | \#E0501A                                  |
| Success / Warning / Error / Info | \#5FD08A / \#F2B544 / \#FF6B6B / \#6CB4FF | \#2F8A55 / \#9A6410 / \#B3261E / \#1F5FA8 |

Signal orange is the colour of cranes, hull primer and life rings, so it belongs to the theme. If Dave prefers his usual teal, swap the accent for \#19C3B1 (dark) and \#0E8F82 (light) and keep everything else.

Verification levels use one scale: "Unverified" in grey outline, "L1 Real person" in accent outline, "L2 Advanced" in solid accent.

### Type

| Role                  | Typeface       | Used for                                      |
|-----------------------|----------------|-----------------------------------------------|
| Display and interface | Space Grotesk  | Headlines, body, buttons, labels              |
| Code and chain data   | JetBrains Mono | Addresses, hashes, DIDs, terminal lines, code |

Small uppercase labels with wide letter spacing mark sections, as in Sortes.

### Motifs

- A faint blueprint grid behind content areas, never behind text blocks

- Technical drawing callouts: thin leader lines, numbered markers, measurement ticks

- Terminal blocks that type out the matching CLI command

- Pill buttons, rounded cards (about 20 px), thin 1 px borders

### Avoid

- Gradients, purple AI glows and generic 3D blobs

- Cartoon ships or anchors used as decoration

- Emoji in the interface

- Made-up numbers. Counters and hashes come from the chain or show a clear loading state

## Site map and navigation

The site has 8 pages plus 3 error pages. Five are must-haves for the submission; the rest are cut in reverse order if time runs short.

| Route                         | Page                                  | Priority | In the nav                                 | Design by |
|-------------------------------|---------------------------------------|----------|--------------------------------------------|-----------|
| /                             | Landing                               | Must     | Logo                                       | Dec 7     |
| /verify                       | Verify (user view + developer view)   | Must     | Verify                                     | Dec 8     |
| /check and /check/\<address\> | ME ID Check (shareable result link)   | Must     | Check                                      | Dec 8     |
| /doctor                       | Doctor                                | Must     | Doctor                                     | Dec 9     |
| /docs/...                     | Docs (sidebar layout, about 12 pages) | Must     | Docs                                       | Dec 9     |
| /templates                    | Templates gallery                     | Should   | Templates                                  | Dec 10    |
| /demo/poll                    | Live demo: one person, one vote       | Should   | From Landing and the Verify success screen | Dec 10    |
| /signals                      | Signals settings                      | Could    | Footer and Docs only                       | Dec 11    |
| Error pages                   | 404, network unreachable, maintenance | Must     | None                                       | Dec 11    |

**Nav (floating, rounded, hides on scroll down):** Shipyard logo, then Verify, Check, Doctor, Templates, Docs, then a network pill, the theme toggle, a GitHub link and the "Get started" button (opens the Docs quickstart). Below 860 px it folds into a menu sheet. A "Connect wallet" button appears only on Verify and the demo, never in the global nav.

**Footer:** four columns plus a bottom line.

- **Build:** Quickstart, Rust kit, Solidity kit, CLI, MCP server

- **Tools:** Verify, Check, Doctor, Templates, Signals

- **Community:** Telegram bot, GitHub, X

- **Network:** ME testnet status, faucet, explorer

- **Bottom line:** "Built for ME Network", "MetaEarth Hackathon 2026: HARBOR", and the theme toggle

Core pages (Landing, Verify, Check, Doctor) are locked by Dec 9, so Patrick can build from Dec 10. The rest follow by Dec 11.

## Page by page

Each page below lists its sections in order, the real data it shows, and the states to design. Design every page in dark and light.

### 1. Landing (/)

The landing page tells the whole story in one scroll and sends each visitor to their path. It is the first thing judges see.

**Hero: the scroll story (pinned for about 5 screens).** A photoreal ship hull on a slipway in a night harbor, with cranes and work lights. It is rendered as an image sequence (for example in Blender) on a transparent background and scrubbed by scroll, like the Sortes kleroterion. Text sits on the left; on phones the ship sits above the text.

| Beat            | Scroll | What you see                                             | Text and overlay                                                        |
|-----------------|--------|----------------------------------------------------------|-------------------------------------------------------------------------|
| 0\. Hero        | 0.00   | The empty slipway at night, cranes lit                   | Headline, sub line, "Get started" and "Try Verify" buttons, install box |
| 1\. Keel        | 0.15   | The keel is laid along the slipway                       | Terminal types npx create-me-app my-dao                                 |
| 2\. Hull        | 0.35   | Frames rise and hull plates close                        | Code line require_me_id(&q, &addr, KycLevel::One)?;                     |
| 3\. Inspection  | 0.55   | An inspector's light sweeps the hull and catches a fault | Doctor callout: "DECIMALS: MEC uses 8 decimals, not 18. Fixed."         |
| 4\. Certificate | 0.70   | A crane lowers a glowing seal onto the bow               | The ME ID certificate card: L1 Real person, 2 of 3 signers              |
| 5\. Launch      | 0.85   | The hull slides into the water, its lights come on       | "Deployed to ME testnet" + a real transaction hash                      |

Add a step rail to jump to any beat and a skip button that leaves the story.

**Hero copy (pick one):**

- "Build on ME without the traps."

- "Ship ME apps that know who's real."

- "From keel to launch on ME Network."

Sub line: "ME ID in one line of Rust or Solidity, an AI Doctor for every error, and an MCP server so your AI agent can build on ME too."

**Fallback if 3D frames take too long:** a blueprint line drawing of the same ship that draws itself as you scroll (stroke animation). Same five beats, same text. Decide by Dec 8.

**Sections after the hero:**

1.  **Live counters.** ME IDs checked, proofs issued, projects created, Doctor fixes, Telegram groups protected. Each number is live, with a small pulsing dot and "updated 2 min ago".

2.  **The traps.** "Six things that break your first ME app": 8 decimals not 18, wrong crate names in the docs, unusual mainnet ports, Solidity can't read ME ID, no test ME IDs, wrong key path. Each card flips from the trap to Shipyard's fix.

3.  **Four ways in.** Tabs for Rust kit, Solidity kit, CLI, and AI agents (MCP). Each tab shows a short real code sample, one sentence, and a "Read the docs" link.

4.  **How ME ID reaches Solidity.** A drawn flow: wallet, then Shipyard reads ME ID from the ME Hub, then 3 independent signers check (2 must agree), then the proof is stored in the MeIdRegistry, then your contract's onlyMeId passes.

5.  **Doctor in action.** An error pastes itself in, and the diagnosis appears with the fix and two source links.

6.  **Telegram.** A phone showing the bot: a join request approved because the person has an ME ID, then a deploy alert in a dev group. Buttons: "Add the bot" and "Set up Signals".

7.  **Try it live.** The one-person-one-vote poll as a card, with "Vote with your wallet".

8.  **Built in the open.** GitHub link, tests passing, the Doctor test score (for example "27 of 30 real ME errors solved"), and the MIT licence.

9.  **Closing call.** "Lay your keel." with the install box and "Get started".

### 2. Verify (/verify)

Verify is where a wallet gets its ME ID proof for Solidity apps. It has a user view (default) and a developer view (toggle, top right). The flow is one card that moves through steps, like the Sortes draw card.

When an app sends someone here, the link carries the app's name, the level it needs and where to return, for example /verify?app=DAO%20Poll&min=1&return=.... The card header then reads "DAO Poll asks you to verify at Level 1".

**The steps:**

1.  **Connect.** Choose MetaMask, Keplr or ME Pass.

2.  **Find your ME ID.** Shipyard reads the ME Hub and shows what it found: level, status, DID.

3.  **Prove it's your wallet.** MetaMask and Keplr: sign a message, which is free and moves no MEC. ME Pass: ME Pass cannot sign messages, so the user sends a tiny amount of testnet MEC from ME Pass to a shown address with a one-time code in the memo. Show a QR code, the address, the amount, the memo code with copy buttons, and a live "waiting for your transfer" state with a countdown.

4.  **Signers check.** Three signer nodes light up one by one; the step passes when 2 agree.

5.  **Recorded.** The proof is written to the MeIdRegistry on ME's EVM. Shipyard sends this transaction, so the user needs no MEC for it.

6.  **Done.** The certificate card: wallet, level, issued date, expiry date, signers 2 of 3, and the transaction link. Buttons: "Return to DAO Poll" (when a return link exists), "Share" and "View in Check".

**States to design:** wallet not installed; wrong network (offer "Add ME testnet", chain 400); signature rejected; no ME ID on this wallet (explain how to get one in ME Pass, plus the testnet faucet page that issues test ME IDs); ME ID inactive; level too low for the app asking; ME Pass transfer not seen before the timer ends; signer service down; already verified (show the existing certificate and a "Renew" button); proof expired.

**Developer view.** The same card on the left. On the right, a panel that fills as each step completes:

- The signed proof as JSON: subject, DID hash, level, issued at, expires at, nonce

- The two signer signatures and which signers gave them

- The registry transaction with a link

- The line a contract uses: modifier onlyMeId(uint8 minLevel)

- The API call: POST /attest {address}

- The matching CLI command: shipyard attest \<address\>

### 3. Check (/check)

Check looks up any wallet's ME ID without connecting anything. It is the quickest proof that Shipyard reads real chain data.

**Layout:** one large input ("Paste an me1 or 0x address") with a network pill beside it, and recent checks underneath. The result opens below and gets its own shareable link, /check/\<address\>.

**The result card:**

- Status (Active or Inactive) and level badge, large

- DID, shortened, with copy

- Both address formats, with the swap icon

- Sub-account: "Linked to me1..." when this wallet is a sub-account

- Fixed deposits: amount, start and unlock date (hide the block when there are none)

- Solidity proof: whether this wallet has a proof in the MeIdRegistry, and when it expires

**"What your contract sees" tabs:** the Rust me_id() result as JSON, and the Solidity levelOf(address) value. Under them, the terminal line shipyard meid \<address\>.

**States to design:** empty; loading; active ME ID; inactive ME ID; no ME ID found; invalid address; sub-account; network error.

### 4. Doctor (/doctor)

Doctor turns any ME error into a cause, a fix and the sources behind it. It runs on the same engine as shipyard doctor and the MCP doctor tool.

**Layout:** input on the left, answer on the right (stacked on phones).

- **Input tabs:** "Error message", "Transaction hash", "Code + error". A "Diagnose" button.

- **Example chips** under the input: four real ME errors a visitor can click to try it.

**The answer card:**

- A rule chip when a fixed rule matched, for example "Rule: DECIMALS". These answers are instant and need no AI.

- **Cause:** one sentence

- **Fix:** numbered steps, with a before and after code block

- **Sources:** cards that link to the exact repo file, for example me-hub/app/keepers/wasm_me_query.go

- **Chain facts used:** live values Doctor read, for example "chain mechain_400-1, gas price 0.02 umec"

- **Did this fix it?** Yes or No buttons

- The terminal line shipyard doctor "\<error\>"

**Below the tool: "How Doctor knows ME".** The repos it indexes (me-hub, ME's ethermint fork, me-docs, the JS and Python SDKs, openroll), when the index was last rebuilt, and the test score from the 30-case test set.

**States to design:** empty; working (shows its steps: rules checked, sources searched, chain read, answer written); answered by a rule; answered with sources; not sure, where it says what it knows and does not guess; busy, when the free AI limit is reached ("Doctor is busy, try again in a minute"); transaction not found.

### 5. Docs (/docs)

Docs cover everything that has no screen, which was Patrick's point for the README. Design one page template and the sidebar; Patrick fills the content.

**Layout:** left sidebar, content in the middle, "On this page" on the right. Search opens with Ctrl+K. Previous and next links at the bottom. A small "Ask Doctor" box on every page.

**Sidebar:**

1.  Quickstart

2.  Concepts: ME ID, levels, addresses, MEC

3.  ME ID Kit for Rust

4.  ME ID Kit for Solidity

5.  Verify and the attester API

6.  CLI reference

7.  MCP server: Claude Code, Cursor, other clients

8.  Doctor

9.  Telegram bot and ME ID Gate

10. Signals

11. Templates

12. Network reference

13. Troubleshooting

**Components:** code blocks with tabs (npm, pnpm, cargo) and copy; callouts for tip, warning and "ME trap"; parameter tables; a config block for the MCP setup with one tab per client.

### 6. Templates (/templates)

A gallery of ready contracts a developer can start from.

- **Filter:** All, Rust, Solidity

- **Cards:** ME ID membership, Escrow, Savings circle, One-person-one-vote poll. Each card shows what it does in one line, language chips, the ME ID level it needs, and a "Live on testnet" link.

- **Detail drawer:** a file tree with a code preview, the command npx create-me-app my-app --template poll, and for Solidity templates a "Deploy to testnet" button using MetaMask.

- **Deploy states:** deploying, deployed (contract address and transaction), failed with the reason and a "Ask Doctor" link.

### 7. Live demo: one person, one vote (/demo/poll)

The best 30 seconds of the video. A poll contract built with the Solidity kit, where each real person gets exactly one vote, even with many wallets.

- **The poll:** a question such as "What should Shipyard build next?", three options, live result bars.

- **Side panel, "Why this works":** the contract line that checks ME ID, and a note that the same person's second wallet is blocked because both share one ME ID.

**States to design:** not connected; connected but not verified (blocked, with "Get verified" opening /verify?app=Shipyard%20Poll&min=1&return=/demo/poll); verified and ready; vote sent (transaction link); already voted; second wallet of the same person blocked.

### 8. Signals (/signals)

Settings for the Telegram alerts. Everything here also works through bot commands, so this page is last in line.

- **Link Telegram:** shows the code from shipyard login --telegram and the /link \<code\> step, then the linked account

- **Your groups:** groups that allowed announcements (with /allow), each with toggles for deploys, releases and test results

- **Watches:** addresses and events being watched (an address, new ME IDs, deploys, transfers above an amount), with add and remove

- **Recent alerts:** the last 20 alerts sent

**States to design:** not linked; linked with no groups; full.

### Error pages

One error page component, three kinds, each on desktop and phone:

| Kind                | Headline idea                 | Action                                   |
|---------------------|-------------------------------|------------------------------------------|
| 404                 | "This berth is empty."        | Back to home, or search the docs         |
| Network unreachable | "Can't reach the ME testnet." | Retry, and a link to ME's status channel |
| Maintenance         | "In dry dock for a moment."   | Expected return time                     |

## Shared components and states

Design these 16 components once on a "System" page in Claude Design, then reuse them on every page. Patrick builds them first.

| Component         | Used on                      | What to design                                                              |
|-------------------|------------------------------|-----------------------------------------------------------------------------|
| Nav               | All                          | Floating rounded bar, hides on scroll down, menu sheet below 860 px         |
| Footer            | All                          | Four columns and the bottom line                                            |
| Theme toggle      | Nav, footer                  | Sun and moon, with an animated switch                                       |
| Network pill      | Nav, Check, Verify           | Green "ME testnet", amber "slow", red "unreachable"; tooltip with chain IDs |
| Address chip      | Everywhere                   | Mono, shortened in the middle, copy, explorer link, me1 and 0x swap         |
| Level badge       | Check, Verify, demo          | Unverified, L1 Real person, L2 Advanced                                     |
| ME ID certificate | Landing, Verify, Check, demo | Full and compact sizes; valid, expired and revoked versions                 |
| Step card         | Verify, demo                 | Each step with done, active, waiting and error looks                        |
| Wallet picker     | Verify, demo, Templates      | MetaMask, Keplr, ME Pass; "not installed" state                             |
| Signer trio       | Verify, Landing              | Three nodes lighting up, "2 of 3 agree"                                     |
| Transaction link  | Everywhere                   | Hash plus pending, confirmed or failed                                      |
| Terminal block    | Every page                   | \$ prompt, typing animation, copy                                           |
| Code block        | Docs, Templates, Doctor      | Language tabs, copy, highlighted lines, before and after diff               |
| Live counter      | Landing                      | Number, pulsing dot, "updated 2 min ago"                                    |
| Source card       | Doctor                       | Repo name, file path, line, link                                            |
| Callout           | Docs, Doctor                 | Tip, warning and "ME trap"                                                  |

**Toasts, one per tone:**

- Success: "Proof recorded on ME testnet."

- Info: "Waiting for your ME Pass transfer."

- Warning: "The ME testnet is slow right now."

- Error: "Signature rejected. Nothing was sent."

**Loading and empty:** skeleton shapes that match the final card, never spinners on their own. Every empty state says what to do next.

**Screen widths:** 390 (phone), 768 (tablet) and 1440 (desktop) are required for every page. Add 360, 430, 1024 and 1920 for Landing, Verify and Check if time allows.

**Accessibility:** text contrast at WCAG AA or better in both themes, a visible accent focus ring, full keyboard use, and all motion turned off when the device asks for reduced motion.

## Copy and sample content

Use this copy and these code samples in the mockups, so the designs read like the real product. Names marked "confirm" are checked on Dec 7 and may change.

### Voice

- Short, plain and confident. Verbs first: "Check a wallet", "Get verified", "Fix this error".

- No hype words such as "revolutionary" or "seamless".

- ME terms exactly as ME writes them: ME ID, MEC, ME Hub, ME Pass.

- No em dashes anywhere on the site.

### Code samples

Rust kit (crate name to confirm):

use shipyard_me_id::{require_me_id, KycLevel};  
  
pub fn join(deps: DepsMut, info: MessageInfo) -\> Result\<Response, ContractError\> {  
require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?;  
// only verified people reach this line  
Ok(Response::new().add_attribute("action", "join"))  
}

Solidity kit (package name to confirm):

import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";  
  
contract Poll is MeIdGated {  
function vote(uint8 option) external onlyMeId(1) {  
// one verified person, one vote  
}  
}

CLI:

\$ npx create-me-app my-dao --template poll  
\$ shipyard meid me1q7x...k3d9  
\$ shipyard deploy --testnet

MCP setup, Claude Code:

claude mcp add shipyard -- npx shipyard-mcp

MCP setup, Cursor and other clients:

{ "mcpServers": { "shipyard": { "command": "npx", "args": \["shipyard-mcp"\] } } }

### Doctor example chips

These four show the range. Replace each with the exact error text from our tests before the demo.

| Example error                                               | Doctor's rule  | One-line fix                                                            |
|-------------------------------------------------------------|----------------|-------------------------------------------------------------------------|
| Connection refused on mainnet port 1317                     | MAINNET_PORT   | ME mainnet's Hub API is on port 11317                                   |
| A transfer that assumes 18 decimals fails for lack of funds | DECIMALS       | MEC has 8 decimals; 1 MEC is 100,000,000 umec                           |
| ME ID lookup returns "not found" (did, code 111)            | DID_NOT_FOUND  | This wallet has no ME ID; get one in ME Pass or the testnet faucet page |
| Solidity contract tries to read ME ID directly              | SOLIDITY_ME_ID | ME's EVM cannot see ME ID; use the Shipyard proof and onlyMeId          |

### Counter labels (Landing)

"ME IDs checked", "Proofs issued", "Projects created", "Errors fixed by Doctor", "Telegram groups protected".

### Names to confirm on Dec 7

- [ ] npm scope @shipyard-me and the create-me-app and shipyard-mcp package names

- [ ] Rust crate name

- [ ] Telegram bot username

- [ ] Website domain (a free Vercel address works for the submission)

## Ready-to-paste Claude Design prompts

Paste the master prompt first, then one page prompt at a time in this order. Each prompt is written to work on its own once the master prompt is in the same canvas.

### Master context (paste first)

You are designing the website for Shipyard, the developer toolkit for ME Network (a Cosmos-based blockchain by Meta Earth). Shipyard is our entry in the MetaEarth Hackathon 2026: HARBOR, Developer Tools track, judged by humans on technical depth, use of ME, value, innovation and UX.  
  
What Shipyard does: it lets any app check that a wallet belongs to a real, verified person (an ME ID) with one line of Rust or Solidity. It also has a CLI (npx create-me-app, shipyard), an MCP server so AI coding agents can build on ME, an AI Doctor that diagnoses ME errors with cited fixes, and a Telegram bot that gates groups to verified people and sends alerts. Everything runs live on ME testnet.  
  
Theme: a shipyard at night in a harbor, drawn with the precision of a ship's blueprint. Ships are built on a slipway, inspected, certified and launched; Shipyard does the same for ME apps. The ME ID proof is drawn as a ship's certificate with a seal, and it is the signature object of the brand.  
  
Tokens. Dark (default): background \#0A1020, surface \#111A2E, raised \#18233A, text \#EEF2F7, muted \#9AA7BB, lines white at 8%, accent \#FF6A2B, success \#5FD08A, warning \#F2B544, error \#FF6B6B, info \#6CB4FF. Light: background \#F2F0EA, surface \#FBFAF6, raised \#EDEAE1, text \#0B1426, muted \#586174, lines navy at 10%, accent \#E0501A, success \#2F8A55, warning \#9A6410, error \#B3261E, info \#1F5FA8. One accent only. Flat surfaces, no gradients.  
  
Type: Space Grotesk for headings, body, buttons and labels. JetBrains Mono for addresses, hashes, DIDs, terminal lines and code. Small uppercase labels with wide letter spacing mark sections.  
  
Motifs: faint blueprint grid behind content areas, technical drawing callouts with thin leader lines and numbered markers, terminal blocks with a \$ prompt, pill buttons, cards with about 20px radius and 1px borders.  
  
Nav: a floating, rounded nav that hides on scroll down and slides back on scroll up, never a sticky bar. Items: Shipyard logo, Verify, Check, Doctor, Templates, Docs, a network pill (green dot, "ME testnet"), a sun and moon theme toggle, GitHub, and a "Get started" button. Below 860px it becomes a menu sheet.  
  
Rules: design every page in dark and light, at 1440, 768 and 390 wide. Design every loading, empty and error state. No gradients, purple glows, cartoon ships, emoji or made-up numbers presented as real. Use sample values like me1q7x...k3d9 and 0x4f2a...91c0. No em dashes in any copy.  
  
Start with a System page: the colour tokens in both themes, type scale, buttons, inputs, chips, alerts, the four toasts, and these components: network pill, address chip (me1 and 0x swap, copy, explorer link), level badge (Unverified grey outline, L1 Real person accent outline, L2 Advanced solid accent), ME ID certificate card (full and compact; valid, expired, revoked), step card, wallet picker (MetaMask, Keplr, ME Pass), signer trio (3 nodes, 2 of 3 agree), transaction link (pending, confirmed, failed), terminal block, code block with tabs and diff, live counter, Doctor source card, and callouts (tip, warning, ME trap).

### Landing

Design the Landing page (/).  
  
Hero: a scroll-driven story pinned for about 5 screens. A photoreal ship hull on a slipway in a night harbor with cranes and work lights, played as an image sequence scrubbed by scroll, on a transparent background so it works in both themes. Text on the left; on phones the ship sits above the text. Beats: 0 empty slipway with headline "Build on ME without the traps.", sub line "ME ID in one line of Rust or Solidity, an AI Doctor for every error, and an MCP server so your AI agent can build on ME too.", buttons "Get started" and "Try Verify", and an install box with npx create-me-app. 1 Keel laid, terminal types npx create-me-app my-dao. 2 Frames and hull plates close, code line require_me_id(&q, &addr, KycLevel::One)?; 3 An inspector's light finds a fault, callout "DECIMALS: MEC uses 8 decimals, not 18. Fixed." 4 A crane lowers a glowing seal onto the bow and the ME ID certificate card appears (L1 Real person, 2 of 3 signers). 5 The hull slides into the water, lights come on, "Deployed to ME testnet" with a transaction hash. Add a step rail and a skip button. Show each beat as its own board.  
  
Then: 1 live counters (ME IDs checked, Proofs issued, Projects created, Errors fixed by Doctor, Telegram groups protected) with pulsing dots; 2 "Six things that break your first ME app" as flip cards, trap on the front, Shipyard's fix on the back; 3 "Four ways in" tabs: Rust kit, Solidity kit, CLI, AI agents (MCP), each with a code sample; 4 a drawn flow of how ME ID reaches Solidity: wallet, ME Hub, 3 signers (2 must agree), MeIdRegistry, onlyMeId passes; 5 Doctor in action: an error and its diagnosis with two source links; 6 Telegram: a phone showing a join request approved by ME ID and a deploy alert, buttons "Add the bot" and "Set up Signals"; 7 the live one-person-one-vote poll as a card, "Vote with your wallet"; 8 "Built in the open": GitHub, tests passing, Doctor test score, MIT licence; 9 closing call "Lay your keel." with the install box; then the footer (Build, Tools, Community, Network columns, "Built for ME Network").

### Verify

Design the Verify page (/verify). It gives a wallet its ME ID proof so Solidity apps can use it. One card moves through steps. A toggle at top right switches between User view (default, simple, no code) and Developer view.  
  
If the link carries an app name and level, the card header says "DAO Poll asks you to verify at Level 1".  
  
Steps: 1 Connect (wallet picker: MetaMask, Keplr, ME Pass). 2 Find your ME ID (Shipyard reads the ME Hub: level, status, DID). 3 Prove it's your wallet: MetaMask and Keplr sign a free message; ME Pass users send a tiny amount of testnet MEC to a shown address with a one-time memo code, shown with a QR code, copy buttons and a live "waiting for your transfer" countdown. 4 Signers check: three nodes light up, passes when 2 agree. 5 Recorded: the proof is written to the MeIdRegistry, Shipyard pays the fee. 6 Done: the full ME ID certificate card with wallet, level, issued and expiry dates, signers 2 of 3 and the transaction link; buttons "Return to DAO Poll", "Share", "View in Check".  
  
Developer view: the same card on the left, and a right panel that fills as steps complete: the signed proof as JSON (subject, DID hash, level, issued at, expires at, nonce), the two signer signatures, the registry transaction, the modifier onlyMeId(uint8 minLevel), the API call POST /attest {address}, and the CLI line shipyard attest \<address\>.  
  
Design these states: wallet not installed; wrong network with "Add ME testnet" (chain 400); signature rejected; no ME ID on this wallet (how to get one in ME Pass or the testnet faucet page); ME ID inactive; level too low for the app; ME Pass transfer not seen in time; signer service down; already verified with "Renew"; proof expired. Phone layouts matter most here.

### Check

Design the Check page (/check and /check/\<address\>). Anyone can look up a wallet's ME ID without connecting a wallet.  
  
One large input "Paste an me1 or 0x address" with a network pill, recent checks below. The result card shows: status (Active or Inactive) and level badge large, DID shortened with copy, both address formats with a swap icon, "Linked to me1..." when it is a sub-account, fixed deposits (amount, start, unlock date; hidden when none), and whether a Solidity proof exists and when it expires. Below it, tabs "What your contract sees": the Rust me_id() result as JSON and the Solidity levelOf(address) value, with the terminal line shipyard meid \<address\>. A share button copies the result link.  
  
States: empty, loading skeleton, active, inactive, no ME ID found, invalid address, sub-account, network error.

### Doctor

Design the Doctor page (/doctor). It turns any ME error into a cause, a fix and the sources behind it.  
  
Left: input with tabs "Error message", "Transaction hash", "Code + error", a "Diagnose" button, and four example chips with real ME errors. Right: the answer card with a rule chip when a fixed rule matched (for example "Rule: DECIMALS", instant), Cause in one sentence, Fix as numbered steps with a before and after code diff, Sources as cards linking to exact repo files (for example me-hub/app/keepers/wasm_me_query.go), Chain facts used (for example chain mechain_400-1, gas price 0.02 umec), "Did this fix it?" Yes and No, and the line shipyard doctor "\<error\>". Below: "How Doctor knows ME" listing indexed repos, last rebuild time and the test score.  
  
States: empty; working, showing its steps (rules checked, sources searched, chain read, answer written); answered by a rule; answered with sources; not sure (says what it knows, does not guess); busy ("Doctor is busy, try again in a minute"); transaction not found.

### Docs

Design the Docs page template (/docs). Left sidebar: Quickstart, Concepts, ME ID Kit for Rust, ME ID Kit for Solidity, Verify and the attester API, CLI reference, MCP server, Doctor, Telegram bot and ME ID Gate, Signals, Templates, Network reference, Troubleshooting. Middle: content. Right: "On this page". Search with Ctrl+K, previous and next links, and a small "Ask Doctor" box. Show the MCP server page as the example: a config block with tabs for Claude Code, Cursor and other clients, and a table of tools (me_id_lookup, get_balance, get_tx, chain_query, convert_address, list_templates, scaffold_project, compile, run_tests, deploy, attest, doctor). Include code blocks with npm, pnpm and cargo tabs, parameter tables and callouts for tip, warning and "ME trap".

### Templates, live demo, Signals and error pages

Design four more screens.  
  
Templates (/templates): filter All, Rust, Solidity. Cards for ME ID membership, Escrow, Savings circle and One-person-one-vote poll, each with a one-line description, language chips, required ME ID level and a "Live on testnet" link. A detail drawer with a file tree, code preview, the command npx create-me-app my-app --template poll, and for Solidity a "Deploy to testnet" button with deploying, deployed and failed states.  
  
Live demo (/demo/poll): a poll "What should Shipyard build next?" with three options and live result bars, where each verified person gets one vote even with many wallets. Side panel "Why this works" with the contract line. States: not connected; connected but not verified (blocked, "Get verified"); ready to vote; vote sent with transaction link; already voted; second wallet of the same person blocked.  
  
Signals (/signals): link Telegram (the code from shipyard login --telegram and the /link step), your groups with toggles for deploys, releases and test results, watches (an address, new ME IDs, deploys, transfers above an amount) with add and remove, and the last 20 alerts. States: not linked, linked with no groups, full.  
  
Error pages, one component with three kinds: 404 "This berth is empty.", network unreachable "Can't reach the ME testnet." with Retry, maintenance "In dry dock for a moment." with the expected return time. Desktop and phone.

## Handoff, deadlines and done

Dave designs every page; Patrick builds the website, with Dave helping where he has time. Design stays one to two days ahead of the build.

### Who does what on the UI

| Work                                                                                                | Owner                                            |
|-----------------------------------------------------------------------------------------------------|--------------------------------------------------|
| All designs in Claude Design, System page first                                                     | Dave                                             |
| Hero 3D frames, or the blueprint fallback                                                           | Dave                                             |
| Website build: pages, components, wallet connections                                                | Patrick                                          |
| Data wiring: Check reads the ME Hub, Verify calls the attester service, Doctor calls the Doctor API | Patrick, with Dave on the attester and kit parts |
| Docs content                                                                                        | Both: each writes the pages for what they built  |
| Design review of every built page                                                                   | Dave                                             |

### Build stack (for Patrick)

- Next.js in apps/web, hosted free on Vercel

- Tailwind CSS with shadcn/ui, themed from the tokens in this brief

- GSAP ScrollTrigger for the hero image sequence and the hiding nav

- wagmi and viem for MetaMask on ME's EVM (chain 400); Keplr for me1 wallets

- Check reads ME ID through the Hub REST lookup /metaearth/did/did?address=\<me1\>

Claude Design boards are built from HTML, so Patrick can open each board and copy its structure and spacing directly.

### Dates

| Date         | Design (Dave)                                          | Build (Patrick)                        |
|--------------|--------------------------------------------------------|----------------------------------------|
| Dec 7        | System page and Landing                                | Repo, Next.js setup, tokens            |
| Dec 8        | Verify and Check; decide 3D hero or blueprint fallback | Shared components from the System page |
| Dec 9        | Doctor and Docs. Core pages locked                     | Landing                                |
| Dec 10       | Templates and live demo                                | Check and Verify                       |
| Dec 11       | Signals, error pages, phone pass                       | Doctor and Docs                        |
| Dec 12 to 15 | Review built pages, fix gaps                           | Templates, demo, Signals, error pages  |
| Dec 16 to 17 | Final polish                                           | Swap in live data, phone testing       |

The video is recorded after the build, Dec 18 to 20, mostly from Landing, Verify, the demo and Doctor.

**One risk to watch:** the 3D hero is the most time-hungry piece and Dave also owns both kits. If the rendered frames are not ready by Dec 12, ship the blueprint line-drawing hero instead. It tells the same story.

### Done means

- [ ] Every page designed in dark and light at 1440, 768 and 390

- [ ] Every state listed in this brief has a board

- [ ] No mock data in the built site: every number, hash and address comes from ME testnet

- [ ] Verify finishes in under 60 seconds on a phone

- [ ] Every page shows its matching CLI command

- [ ] Lighthouse accessibility score of 90 or more on Landing, Verify and Check

- [ ] Reduced motion turns off the scroll story and all loops
