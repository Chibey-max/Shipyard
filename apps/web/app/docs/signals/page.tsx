import type { Metadata } from "next";
import { CodeBlock } from "@/components/shipyard/code-block";
import { Callout } from "@/components/shipyard/callout";
import { Block, C, DocHeader, DocLink, Ext, H2, Prose, Table } from "@/components/docs/prose";
import { BOT_LINK, BOT_USERNAME } from "@/lib/docs";

export const metadata: Metadata = { title: "Signals" };

export default function SignalsDocs() {
  return (
    <>
      <DocHeader slug="signals" eyebrow="Tools" />

      <Prose>
        <p>
          Signals sends ME testnet events to a Telegram chat: transactions on an address you care about, new ME IDs, new contracts, and large transfers. Add{" "}
          <Ext href={BOT_LINK}>@{BOT_USERNAME}</Ext> to a chat (or message it privately) and tell it what to watch.
        </p>
      </Prose>

      <H2>Watch something</H2>
      <Block>
        <CodeBlock
          lang="bash"
          code={`/watch me1q30g...hzl        # every transaction from, to or calling this account
/watch deploys              # new EVM contracts and CosmWasm instances
/watch meid                 # new ME IDs and ME ID status changes
/watch transfers 100        # MEC transfers of 100 MEC or more
/watches                    # what this chat watches
/unwatch deploys            # stop one
/unwatch all                # stop all`}
        />
      </Block>
      <Table
        head={["Command", "Alerts on"]}
        rows={[
          [<C key="1">/watch &lt;me1 or 0x&gt;</C>, "Any transaction from, to or calling that account, including failed ones. me1 and 0x are the same account."],
          [<C key="2">/watch meid</C>, "New ME IDs (create_did) and ME ID status changes (update_did_status)"],
          [<C key="3">/watch deploys</C>, "New EVM contracts, with the address from the receipt, and CosmWasm instantiations"],
          [<C key="4">/watch transfers &lt;MEC&gt;</C>, "MEC transfers of at least that amount, bank or EVM value. Fees are left out."],
          [<C key="5">/unwatch &lt;same&gt;, /unwatch all</C>, "Stop one watch, or all of a chat's"],
        ]}
      />
      <Prose>
        <p>Each alert is a few lines with the block and an explorer link. A chat holds up to 20 watches.</p>
      </Prose>

      <H2>How fast</H2>
      <Prose>
        <p>
          Once a minute the bot searches every ME Hub block since its last run and matches the transactions against every watch. Alerts usually arrive within a
          minute or two of the block. On a busy minute it sends up to 15 alerts and the rest follow in the next run, so none are dropped.
        </p>
      </Prose>

      <H2>From the CLI</H2>
      <Prose>
        <p>
          Link the CLI once with <C>shipyard login --telegram</C>, and your deploys, test runs and proofs report to the chat. Send your own messages with{" "}
          <C>shipyard notify</C>, or post to a group that allowed it with <C>shipyard announce</C>. Details on <DocLink slug="telegram" />.
        </p>
      </Prose>
      <Block>
        <CodeBlock lang="bash" code={'shipyard notify "deploy finished"\nshipyard announce --group my-dao "the poll is open"'} />
      </Block>
      <Callout kind="tip" title="In CI" className="mt-6">
        Run <C>shipyard notify</C> as the last step of a deploy job to hear about it on your phone. The commands ship in CLI 0.1.7.
      </Callout>
    </>
  );
}
