import { Closing } from "@/components/landing/closing";
import { Counters } from "@/components/landing/counters";
import { DoctorDemo } from "@/components/landing/doctor-demo";
import { Flow } from "@/components/landing/flow";
import { Open } from "@/components/landing/open";
import { PollCard } from "@/components/landing/poll-card";
import { Section } from "@/components/landing/section";
import { Stage } from "@/components/landing/stage";
import { Telegram } from "@/components/landing/telegram";
import { Traps } from "@/components/landing/traps";
import { WaysIn } from "@/components/landing/ways-in";

export default function Home() {
  return (
    <>
      <Stage />

      <Section id="live" index={1} eyebrow="Live from ME testnet" title="Every number here comes from the chain." sub="Counters refresh every minute. The last three switch on as each service goes live, and until then they say so.">
        <Counters />
      </Section>

      <Section id="traps" index={2} eyebrow="The traps" title="Six things that break your first ME app." sub="Each one tripped a real team building on ME. Hover or tap a card to see how Shipyard handles it. The text comes straight from Doctor's rules.">
        <Traps />
      </Section>

      <Section id="ways-in" index={3} eyebrow="Four ways in" title="Build the way you already build." sub="Rust for CosmWasm, Solidity for ME's EVM, a CLI for the terminal and an MCP server for your AI agent.">
        <WaysIn />
      </Section>

      <Section id="flow" index={4} eyebrow="How ME ID reaches Solidity" title="ME's EVM cannot see ME ID. Shipyard carries it across." sub="Five stations, from a wallet to a modifier that passes.">
        <Flow />
      </Section>

      <Section id="doctor" index={5} eyebrow="Doctor in action" title="Paste the error. Get the cause, the fix and the source." sub="Doctor matches known ME traps by rule first. When nothing matches and it cannot find support, it says unknown.">
        <DoctorDemo />
      </Section>

      <Section id="telegram" index={6} eyebrow="The harbor radio" title="Shipyard in your Telegram.">
        <Telegram />
      </Section>

      <Section id="try" index={7} eyebrow="Try it live" title="One person, one vote, on ME testnet." sub="A real contract built from the poll template. Your ME ID decides whether your vote counts, not your wallet count.">
        <PollCard />
      </Section>

      <Section id="open" index={8} eyebrow="Built in the open" title="Read every line.">
        <Open />
      </Section>

      <Closing />
    </>
  );
}
