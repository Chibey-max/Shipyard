"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { decodeErrorResult, decodeFunctionResult, encodeFunctionData, parseAbi } from "viem";
import { AddressChip } from "@/components/shipyard/address-chip";
import { Skeleton } from "@/components/shipyard/skeletons";
import { TxLink } from "@/components/shipyard/tx-link";
import { CONTRACTS } from "@/lib/chain";
import { TESTNET } from "@/lib/me";
import type { PollState } from "@/lib/poll";
import { cn } from "@/lib/utils";
import { connectMetaMask, metamask, switchToMe, txLink, VerifyError } from "@/lib/verify";

const POLL = parseAbi([
  "function vote(uint256 option)",
  "function voteOf(address voter) view returns (bool voted, uint256 option)",
  "error PollClosed(uint64 endsAt)",
  "error NoSuchOption(uint256 option)",
  "error AlreadyVoted(address voter)",
  "error NotVerified(address account, uint8 have, uint8 need)",
  "error NoMeId(address account)",
  "error SeatTaken(bytes32 didHash, address holder)",
]);
const REGISTRY = parseAbi(["function levelOf(address account) view returns (uint8)"]);

type Me = { address: string; level: number; voted: number | null; balance: bigint };
type Refusal = { title: string; body: string; verify?: boolean };

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

/** The revert data MetaMask passes back from a failed eth_call, wherever this version puts it. */
function revertData(e: unknown): `0x${string}` | null {
  const seen = new Set<unknown>();
  const walk = (v: unknown): `0x${string}` | null => {
    if (!v || seen.has(v)) return null;
    if (typeof v === "string") return /^0x[0-9a-fA-F]{8,}$/.test(v) ? (v as `0x${string}`) : null;
    if (typeof v !== "object") return null;
    seen.add(v);
    const o = v as Record<string, unknown>;
    return walk(o.data) ?? walk(o.error) ?? walk(o.originalError) ?? walk(o.cause);
  };
  return walk(e);
}

/** Plain words for each way the poll contract can refuse a vote. */
function refusal(e: unknown, options: string[]): Refusal {
  const data = revertData(e);
  if (data) {
    try {
      const d = decodeErrorResult({ abi: POLL, data });
      switch (d.errorName) {
        case "SeatTaken":
          return { title: "Turned away: this person already voted.", body: `Another wallet of the same ME ID, ${short(d.args[1] as string)}, holds this person's vote. One person, one vote, however many wallets.` };
        case "AlreadyVoted":
          return { title: "This wallet already voted.", body: "Each verified person votes once, and a vote cannot be changed." };
        case "NotVerified":
          return { title: "This wallet has no Shipyard proof yet.", body: `The registry has level ${d.args[1]} for it and the poll needs level ${d.args[2]}. Verify your ME ID first; it is free.`, verify: true };
        case "NoMeId":
          return { title: "This wallet has no ME ID on record.", body: "Verify your ME ID first; it is free.", verify: true };
        case "PollClosed":
          return { title: "The poll is closed.", body: "Votes are no longer accepted." };
        case "NoSuchOption":
          return { title: "That option does not exist.", body: `The poll has ${options.length} options.` };
      }
    } catch {}
  }
  const msg = e instanceof Error ? e.message : String(e);
  if ((e as { code?: number })?.code === 4001 || /reject|denied|cancel/i.test(msg)) return { title: "The vote was cancelled in MetaMask.", body: "Nothing was sent." };
  if (/insufficient funds/i.test(msg)) return { title: "This wallet needs a little testnet MEC for gas.", body: "Voting is a transaction. Get free testnet MEC from the ME faucet, then vote again." };
  return { title: "The vote did not go through.", body: msg.slice(0, 300) };
}

/** Vote in the live one-person-one-vote poll on ME testnet with MetaMask. */
export function VoteFlow() {
  const [poll, setPoll] = useState<PollState | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [wrongChain, setWrongChain] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<Refusal | null>(null);
  const [sent, setSent] = useState<{ hash: string; status: "pending" | "confirmed" | "failed"; href?: string } | null>(null);

  const loadPoll = useCallback(async () => {
    try {
      const r = await fetch(`/api/poll?t=${Date.now()}`, { cache: "no-store" });
      const b = await r.json();
      if (!r.ok) setPollError(b.error ?? "The poll did not load.");
      else {
        setPoll(b as PollState);
        setPollError(null);
      }
    } catch {
      setPollError("The poll did not load.");
    }
  }, []);
  useEffect(() => {
    loadPoll();
  }, [loadPoll]);

  const call = async (to: string, data: `0x${string}`, from?: string) => (await metamask()!.request({ method: "eth_call", params: [{ to, data, ...(from ? { from } : {}) }, "latest"] })) as `0x${string}`;

  const readMe = async (address: string) => {
    setBusy("Reading the registry and the poll");
    try {
      const [lvl, vo, bal] = await Promise.all([
        call(CONTRACTS.registry, encodeFunctionData({ abi: REGISTRY, functionName: "levelOf", args: [address as `0x${string}`] })),
        call(CONTRACTS.poll, encodeFunctionData({ abi: POLL, functionName: "voteOf", args: [address as `0x${string}`] })),
        metamask()!.request({ method: "eth_getBalance", params: [address, "latest"] }) as Promise<string>,
      ]);
      const level = Number(decodeFunctionResult({ abi: REGISTRY, functionName: "levelOf", data: lvl }));
      const [voted, option] = decodeFunctionResult({ abi: POLL, functionName: "voteOf", data: vo }) as readonly [boolean, bigint];
      setMe({ address, level, voted: voted ? Number(option) : null, balance: BigInt(bal) });
    } catch (e) {
      setProblem({ title: "Could not read ME testnet through MetaMask.", body: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  const connect = async () => {
    setProblem(null);
    setBusy("Waiting for MetaMask");
    try {
      const r = await connectMetaMask();
      setWrongChain(!r.chainOk);
      if (!r.chainOk) return setBusy(null);
      await readMe(r.address);
    } catch (e) {
      setBusy(null);
      const code = e instanceof VerifyError ? e.code : "";
      setProblem(
        code === "NOT_INSTALLED"
          ? { title: "MetaMask is not installed in this browser.", body: "On a phone, open this page in the MetaMask app's browser." }
          : { title: code === "REJECTED" ? "The connection was cancelled." : "MetaMask did not connect.", body: e instanceof Error ? e.message : String(e) },
      );
    }
  };

  const addNetwork = async () => {
    setProblem(null);
    setBusy("Waiting for MetaMask");
    try {
      await switchToMe();
      const r = await connectMetaMask();
      setWrongChain(!r.chainOk);
      if (r.chainOk) await readMe(r.address);
      else setBusy(null);
    } catch (e) {
      setBusy(null);
      setProblem({ title: "MetaMask did not switch networks.", body: e instanceof Error ? e.message : String(e) });
    }
  };

  const vote = async (option: number) => {
    if (!me || !poll) return;
    setProblem(null);
    setSent(null);
    const data = encodeFunctionData({ abi: POLL, functionName: "vote", args: [BigInt(option)] });
    const p = metamask()!;
    try {
      // dry run first: a refusal is shown in plain words and costs nothing
      setBusy("Asking the poll contract");
      await call(CONTRACTS.poll, data, me.address);
      setBusy("Confirm the vote in MetaMask");
      const hash = (await p.request({ method: "eth_sendTransaction", params: [{ from: me.address, to: CONTRACTS.poll, data }] })) as string;
      setSent({ hash, status: "pending" });
      setBusy("Waiting for ME testnet to include the vote");
      let receipt: { status: string } | null = null;
      for (let i = 0; i < 60 && !receipt; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        receipt = (await p.request({ method: "eth_getTransactionReceipt", params: [hash] })) as { status: string } | null;
      }
      const ok = receipt?.status === "0x1";
      const link = await txLink(hash);
      setSent({ hash, status: receipt ? (ok ? "confirmed" : "failed") : "pending", href: link.href ?? undefined });
      if (receipt && !ok) setProblem({ title: "ME testnet included the vote but it failed.", body: "Open the transaction for the reason." });
      await Promise.all([loadPoll(), readMe(me.address)]);
    } catch (e) {
      setProblem(refusal(e, poll.options.map((o) => o.label)));
    } finally {
      setBusy(null);
    }
  };

  const total = poll?.options.reduce((n, o) => n + o.votes, 0) ?? 0;
  const canVote = !!me && !busy && me.voted === null && !!poll?.open;
  const verifyHref = `/verify?app=${encodeURIComponent("Shipyard poll")}&min=${poll?.minLevel ?? 1}&return=${encodeURIComponent("/vote")}`;

  return (
    <div className="card relative min-w-0 overflow-hidden p-5 sm:p-7" aria-busy={!!busy}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-muted">
          <span className={cn("dot size-1.5", poll?.open ? "text-success" : "text-muted")} />
          {poll ? (poll.open ? (poll.endsAt ? `Open until ${new Date(poll.endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}` : "Open, no end date") : "Closed") : "Reading the contract"}
        </p>
        <AddressChip address={CONTRACTS.poll} />
      </div>

      {pollError ? (
        <p className="mt-8 text-[15px] text-error-text">{pollError}</p>
      ) : poll ? (
        <>
          <h2 className="mt-6 text-[clamp(22px,2.4vw,30px)] font-semibold leading-tight tracking-[-0.025em]">{poll.question}</h2>
          <ul className="mt-6 grid gap-2.5">
            {poll.options.map((o, i) => {
              const share = total ? o.votes / total : 0;
              const mine = me?.voted === i;
              return (
                <li key={o.label}>
                  <button
                    type="button"
                    disabled={!canVote}
                    onClick={() => vote(i)}
                    className={cn(
                      "relative w-full overflow-hidden rounded-[3px] border px-4 py-3 text-left transition-colors",
                      mine ? "border-accent" : "border-line",
                      canVote ? "cursor-pointer hover:border-accent" : "cursor-default",
                    )}
                  >
                    <span className="poll-bar" style={{ transform: `scaleX(${share})` }} aria-hidden />
                    <span className="relative flex items-center justify-between gap-3">
                      <span className="text-[15.5px] font-medium">
                        {o.label}
                        {mine ? <span className="ml-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted">your vote</span> : null}
                      </span>
                      <span className="font-mono text-[12.5px] text-muted">
                        {o.votes} {o.votes === 1 ? "vote" : "votes"}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-[13.5px] text-muted">
            {total === 0 ? "No votes yet." : `${total} verified ${total === 1 ? "person has" : "people have"} voted.`} Needs ME ID level {poll.minLevel}; one person, one vote.
          </p>
        </>
      ) : (
        <div className="mt-6 grid gap-2.5">
          <Skeleton className="h-8 w-[80%]" />
          <Skeleton className="mt-3 h-12" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      )}

      <div className="mt-7 grid gap-3 border-t border-line pt-6">
        {!me && !wrongChain ? (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={connect} disabled={!!busy}>
              Connect MetaMask
            </button>
            <span className="text-[13.5px] text-muted">Step 1 of 2. Then pick an option above.</span>
          </div>
        ) : null}
        {wrongChain ? (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary" onClick={addNetwork} disabled={!!busy}>
              Switch MetaMask to ME testnet
            </button>
            <span className="text-[13.5px] text-muted">The poll lives on ME testnet, chain {TESTNET.evmChainId}.</span>
          </div>
        ) : null}
        {me ? (
          <div className="grid gap-1.5 text-[14px]">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-muted">Wallet</span> <AddressChip address={me.address} />
            </p>
            <p className="text-muted">
              {me.level >= (poll?.minLevel ?? 1)
                ? `Verified in the Shipyard registry at level ${me.level}.`
                : "No Shipyard proof for this wallet yet. Voting will be refused until you verify."}
              {me.voted !== null && poll ? ` This wallet voted for ${poll.options[me.voted]?.label}.` : canVote ? " Pick an option above to vote." : ""}
            </p>
            {me.balance === 0n ? (
              <p className="text-muted">
                This wallet has no testnet MEC for gas.{" "}
                <a href={TESTNET.faucet} target="_blank" rel="noreferrer" className="docs-link">
                  Get some from the ME faucet
                </a>
                .
              </p>
            ) : null}
          </div>
        ) : null}
        {busy ? <p className="font-mono text-[12.5px] uppercase tracking-[0.12em] text-muted">{busy}…</p> : null}
        {sent ? <TxLink hash={sent.hash} status={sent.status} href={sent.href} /> : null}
        {problem ? (
          <div role="alert" className="rounded-[3px] border border-line p-4">
            <p className="font-medium text-error-text">{problem.title}</p>
            <p className="mt-1 text-[14px] text-muted">{problem.body}</p>
            {problem.verify ? (
              <Link href={verifyHref} className="btn btn-primary mt-4 inline-flex">
                Verify my ME ID
              </Link>
            ) : null}
          </div>
        ) : null}
        {me && me.level < (poll?.minLevel ?? 1) && !problem?.verify ? (
          <Link href={verifyHref} className="btn mt-1 inline-flex w-fit">
            Verify my ME ID first
          </Link>
        ) : null}
      </div>
    </div>
  );
}
