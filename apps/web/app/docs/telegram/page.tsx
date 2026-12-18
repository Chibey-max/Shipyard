import type { Metadata } from "next";
import { CodeBlock } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, Ext, H2, H3, Prose, Step, Steps, Table } from "@/components/docs/prose";
import { BOT_LINK, BOT_USERNAME } from "@/lib/docs";

export const metadata: Metadata = { title: "Telegram bot and ME ID Gate" };

export default function TelegramDocs() {
  return (
    <>
      <DocHeader slug="telegram" eyebrow="Tools" />

      <Prose>
        <p>
          <Ext href={BOT_LINK}>@{BOT_USERNAME}</Ext> keeps a Telegram group to verified people: one ME ID, one seat. It also answers ME questions in chat, sends
          chain alerts (see <DocLink slug="signals" />) and carries reports from the CLI. It runs on ME testnet, holds no wallet key and signs nothing.
        </p>
      </Prose>
      <Block>
        <a href={BOT_LINK} target="_blank" rel="noreferrer" className="btn btn-primary">
          Open @{BOT_USERNAME} in Telegram
        </a>
      </Block>

      <H2>Gate a group</H2>
      <Steps>
        <Step title="Add the bot as an admin">
          <p>
            Add @{BOT_USERNAME} to the group and make it an admin with the <strong>Invite users via link</strong> right. It needs no other rights.
          </p>
        </Step>
        <Step title="Turn the gate on">
          <Block>
            <CodeBlock lang="bash" code={"/gate on\n/gate level 1      # 1 Real person, 2 Advanced"} />
          </Block>
        </Step>
        <Step title="Turn on join requests">
          <p>
            On an invite link, turn on <strong>Request admin approval</strong>. In a public group, turn on <strong>Approve new members</strong>. Everyone who joins
            now asks first, and the bot answers for you.
          </p>
        </Step>
        <Step title="Check it">
          <p>
            <C>/status</C> shows the gate, the level and how many seats are taken.
          </p>
        </Step>
      </Steps>

      <H2>How a join works</H2>
      <Prose>
        <ol>
          <li>Someone asks to join. The bot messages them privately with two choices.</li>
          <li>
            <strong>ME Pass:</strong> they send their me1 address. The bot shows an exact amount (under 0.001 MEC) and a memo to send to the attesters&apos;
            address. It checks every minute; &quot;I have sent it&quot; checks at once.
          </li>
          <li>
            <strong>MetaMask or Keplr:</strong> a button opens a page where the wallet signs a message. Signing is free and sends no transaction.
          </li>
          <li>When 2 of 3 attesters agree, the bot approves the request and the seat is taken by that ME ID.</li>
          <li>
            A second Telegram account with the same ME ID is declined, with the reason. So is no ME ID, an inactive one, a level too low, or a wallet that is not
            linked. A request with no proof after 10 minutes is declined.
          </li>
          <li>Each seat&apos;s ME ID is read again every 24 hours. A member whose ME ID is gone, inactive or below the level is removed and told why.</li>
        </ol>
      </Prose>
      <Callout kind="tip" title="Already proved once?" className="mt-6">
        Someone who has proved a wallet with the bot can join another gated group at once. The bot reads their ME ID again live.
      </Callout>

      <H2>Commands</H2>
      <H3>Group admins</H3>
      <Table
        head={["Command", "What it does"]}
        rows={[
          [<C key="1">/gate on</C>, "Answer join requests with an ME ID check"],
          [<C key="2">/gate off</C>, "Stop checking. Seats are kept."],
          [<C key="3">/gate level 1|2</C>, "The level needed: 1 Real person, 2 Advanced"],
          [<C key="4">/allow</C>, "Let admins post to this group with shipyard announce"],
          [<C key="5">/disallow</C>, "Stop that"],
          [<C key="6">/status</C>, "Gate, level and seats"],
        ]}
      />
      <H3>Developers</H3>
      <Table
        head={["Command", "What it does"]}
        rows={[
          [<C key="1">/meid &lt;address&gt;</C>, "ME ID level and status, as shipyard meid"],
          [<C key="2">/tx &lt;hash&gt;</C>, "Transaction result and explorer link"],
          [<C key="3">/doctor &lt;error&gt;</C>, "Cause and fix, as on the Doctor page"],
          [<C key="4">/deploy</C>, "Your latest deploy, from the linked CLI"],
          [<C key="5">/link &lt;code&gt;</C>, "Pair this chat with shipyard login --telegram"],
          [<C key="6">/watch, /unwatch, /watches</C>, "Chain alerts. See Signals."],
          [<C key="7">/help</C>, "Every command"],
        ]}
      />

      <H2>Connect the CLI</H2>
      <Block>
        <CodeBlock
          lang="bash"
          code={`shipyard login --telegram          # prints a one-time code
# in a private chat with the bot:  /link <code>   (within 10 minutes)
shipyard notify "tests are green"
shipyard announce --group my-dao "v2 is live on testnet"`}
        />
      </Block>
      <Prose>
        <ul>
          <li>After login, deploy, test and attest report to your chat on their own.</li>
          <li>
            <C>announce</C> needs the group&apos;s admin to run <C>/allow</C> there, and you must be an admin of that group. At most one post a minute per group.
          </li>
          <li>
            These commands ship in CLI 0.1.7. <C>shipyard logout --telegram</C> forgets the link on this machine.
          </li>
        </ul>
      </Prose>

      <H2>What the bot stores</H2>
      <Prose>
        <p>
          Telegram user and chat IDs, the main me1 address, keccak256 of the DID, and the level. No DIDs, names or documents. CLI tokens are stored only as a sha256
          hash.
        </p>
      </Prose>

      <H2>Run your own</H2>
      <Prose>
        <p>
          The bot is a Cloudflare Worker with D1, on the free plan. The deploy steps are in <C>services/bot/README.md</C> in the repo. Point the CLI at it with{" "}
          <C>shipyard config set botUrl &lt;url&gt;</C>.
        </p>
      </Prose>
    </>
  );
}
