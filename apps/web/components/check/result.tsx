import Link from "next/link";
import { Suspense } from "react";
import { describeMeId, formatMec, type MeId } from "@shipyard-me/sdk";
import { ArrowIcon, ExternalIcon } from "@/components/icons";
import { AddressChip } from "@/components/shipyard/address-chip";
import { Callout } from "@/components/shipyard/callout";
import { CodeTabs } from "@/components/shipyard/code-block";
import { CopyButton } from "@/components/shipyard/copy-button";
import { LevelBadge } from "@/components/shipyard/level-badge";
import { Skeleton } from "@/components/shipyard/skeletons";
import { TerminalBlock } from "@/components/shipyard/terminal-block";
import { CONTRACTS } from "@/lib/chain";
import { readDeposits, readHub, readRegistry, rustMeId, type Addresses } from "@/lib/check";
import { shorten } from "@/lib/me";
import { cn } from "@/lib/utils";
import { RememberCheck } from "./check-form";
import { RetryButton } from "./retry";

const FAUCET = "https://www.mec.me/en-US/faucet";
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fromSec = (s: number) => day.format(new Date(s * 1000));
const fromIso = (s: string) => {
  const d = new Date(/^\d+$/.test(s) ? Number(s) * 1000 : s);
  return Number.isNaN(d.getTime()) ? s : day.format(d);
};

function Row({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-2 border-t border-line py-4 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center sm:gap-6", className)}>
      <dt className="mono-label">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

const TONE = {
  active: { dot: "text-success", text: "text-success-text", word: "Active ME ID" },
  inactive: { dot: "text-warning", text: "text-warning-text", word: "Inactive ME ID" },
  sub: { dot: "text-info", text: "text-info-text", word: "Sub-account" },
  none: { dot: "text-muted", text: "text-muted", word: "No ME ID" },
} as const;

/** The ME Hub answer for one address: status and level, DID, both formats, links and deposits. */
export async function HubCard({ addr }: { addr: Addresses }) {
  const [hub, deposits] = await Promise.all([readHub(addr.me1), readDeposits(addr.me1)]);
  if (!hub.ok) return <NetworkError message={hub.error} />;

  const { meId, linkedTo } = hub;
  const kind = linkedTo ? "sub" : meId.status;
  const tone = TONE[kind];
  const shown: MeId = linkedTo?.meId ?? meId;
  const counts = shown.status === "active";

  return (
    <article className="card overflow-hidden" aria-labelledby="result-title">
      <RememberCheck address={addr.me1} />
      <header className="flex flex-wrap items-start justify-between gap-5 p-5 sm:p-7">
        <div className="min-w-0">
          <p className="mono-label">ME ID on mechain_400-1</p>
          <h2 id="result-title" className={cn("mt-3 flex items-center gap-3 text-[clamp(28px,3.4vw,40px)] font-semibold leading-none tracking-[-0.035em]")}>
            <span className={cn("dot size-2.5", tone.dot)} data-ping={kind === "active" ? "" : undefined} />
            {tone.word}
          </h2>
          <p className="mt-3 max-w-[56ch] text-[15px] leading-relaxed text-muted">
            {kind === "active" && `This wallet is a verified person on ME at level ${meId.level}. Contracts that ask for level ${meId.level} or lower let it in.`}
            {kind === "inactive" && "This wallet has an ME ID, but it is not active. An inactive ME ID never counts as verified, whatever its level."}
            {kind === "sub" && "ME Hub has no ME ID record for this address itself. It is the sub-account of another wallet, and that wallet's ME ID is the one that counts."}
            {kind === "none" && "ME Hub has no ME ID for this wallet. Contracts that check ME ID will refuse it."}
          </p>
        </div>
        <LevelBadge level={counts ? shown.level : shown.status === "none" ? 0 : shown.level} size="lg" muted={!counts && shown.status !== "none"} />
      </header>

      <dl className="px-5 sm:px-7">
        <Row label="Address">
          <AddressChip address={addr.me1} className="max-w-full" />
        </Row>
        {linkedTo && (
          <Row label="Linked to">
            <div className="flex flex-wrap items-center gap-3">
              <AddressChip address={linkedTo.main} />
              <Link href={`/check/${linkedTo.main}`} className="link inline-flex items-center gap-1 text-[14px] font-medium">
                Check the main wallet
                <ArrowIcon className="size-4" />
              </Link>
            </div>
            <p className="mt-2 text-[13.5px] text-muted">
              {describeMeId(linkedTo.meId)} on the main wallet. Rust contracts accept this sub-account with <code className="font-mono text-[12.5px] text-text">require_me_id_via_main</code>.
            </p>
          </Row>
        )}
        {meId.did && (
          <Row label="DID">
            <span className="inline-flex items-center gap-1 font-mono text-[14px]">
              {shorten(meId.did, 6, 4)}
              <CopyButton text={meId.did} label="Copy the DID" />
            </span>
          </Row>
        )}
        {meId.subAccount && (
          <Row label="Sub-account">
            <AddressChip address={meId.subAccount} />
          </Row>
        )}
        {deposits && deposits.length > 0 && (
          <Row label="Fixed deposits">
            <ul className="grid gap-2">
              {deposits.map((d) => (
                <li key={d.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 rounded-[3px] border border-line px-3.5 py-2.5">
                  <span className="font-mono text-[14px]">{formatMec(d.principal.amount)}</span>
                  <span className="font-mono text-[12px] text-muted">
                    {fromIso(d.startTime)} to {fromIso(d.endTime)}
                  </span>
                </li>
              ))}
            </ul>
          </Row>
        )}
        <Row label="Solidity proof">
          <Suspense fallback={<Skeleton className="h-6 w-64" />}>
            <ProofLine evm={addr.evm as `0x${string}`} canVerify={counts} />
          </Suspense>
        </Row>
      </dl>

      {kind === "none" && (
        <div className="px-5 pb-6 sm:px-7">
          <Callout kind="tip" title="Get a testnet ME ID">
            Testnet ME IDs are issued through ME Pass and the{" "}
            <a href={FAUCET} target="_blank" rel="noreferrer" className="link">
              testnet faucet page
            </a>
            . If this wallet is linked to another one as a sub-account, check that main wallet instead.
          </Callout>
        </div>
      )}
      {kind === "inactive" && (
        <div className="px-5 pb-6 sm:px-7">
          <Callout kind="warning" title="Inactive does not count">
            The Rust kit, the Solidity kit and Verify all treat this wallet as unverified until ME reactivates the ME ID.
          </Callout>
        </div>
      )}
    </article>
  );
}

/** The MeIdRegistry line: a live proof, an expired or revoked one, or none yet. */
async function ProofLine({ evm, canVerify }: { evm: `0x${string}`; canVerify: boolean }) {
  const r = await readRegistry(evm);
  if (!r.ok) return <p className="text-[14px] text-warning-text">{r.error} The ME ID above is unaffected.</p>;
  const now = Date.now() / 1000;
  if (r.revokedAt) return <p className="text-[14.5px]">Revoked on {fromSec(r.revokedAt)}. Solidity contracts see level 0.</p>;
  if (r.record && r.level > 0)
    return (
      <p className="flex flex-wrap items-center gap-2.5 text-[14.5px]">
        <LevelBadge level={r.level} />
        Live in <code className="ident">MeIdRegistry</code> until {fromSec(r.record.expiresAt)}.
      </p>
    );
  if (r.record && r.record.expiresAt <= now)
    return (
      <p className="flex flex-wrap items-center gap-3 text-[14.5px]">
        Expired on {fromSec(r.record.expiresAt)}.
        {canVerify && (
          <Link href="/verify" className="link font-medium">
            Renew in Verify
          </Link>
        )}
      </p>
    );
  return (
    <p className="flex flex-wrap items-center gap-3 text-[14.5px] text-muted">
      No proof in <code className="ident">MeIdRegistry</code> yet, so Solidity contracts see level 0.
      {canVerify && (
        <Link href="/verify" className="link font-medium text-text">
          Get one in Verify
        </Link>
      )}
    </p>
  );
}

/** What a contract sees for this address: Rust me_id() and Solidity levelOf(), plus the CLI line. */
export async function ContractSees({ addr }: { addr: Addresses }) {
  const [hub, reg] = await Promise.all([readHub(addr.me1), readRegistry(addr.evm as `0x${string}`)]);
  if (!hub.ok) return null;
  const rust = JSON.stringify(rustMeId(addr.me1, hub.meId), null, 2);
  const sol = reg.ok
    ? `// MeIdRegistry ${CONTRACTS.registry}\nregistry.levelOf(${addr.evm}); // returns ${reg.level}\nregistry.isVerified(${addr.evm}, 1); // returns ${reg.level >= 1}`
    : `// the testnet EVM did not answer; try again in a minute`;
  const lines = [
    `ME ID   ${describeMeId(hub.meId)}`,
    `Status  ${hub.meId.status}`,
    `Level   ${hub.meId.level}`,
    `me1     ${addr.me1}`,
    `0x      ${addr.evm}`,
  ];
  if (hub.meId.subAccount) lines.push(`Sub-account  ${hub.meId.subAccount}`);
  if (hub.meId.status === "none") lines.push("No ME ID on this address. If it is a sub-account, look up its main address instead.");
  return (
    <section aria-labelledby="sees-title" className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="sees-title" className="text-[22px] font-semibold tracking-[-0.02em]">
          What your contract sees
        </h2>
        <a href={`https://www.explorer-testnet.me/en_US/accountDetails/${addr.me1}`} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1.5 text-[14px] text-muted hover:text-text">
          Open in the explorer
          <ExternalIcon className="size-3.5" />
        </a>
      </div>
      <CodeTabs
        tabs={[
          { label: "Rust: me_id()", lang: "json", code: rust, title: "shipyard_me_id::me_id" },
          { label: "Solidity: levelOf()", lang: "solidity", code: sol, title: "MeIdRegistry on chain 400" },
        ]}
      />
      <TerminalBlock title="~" autoplay={false} lines={[{ cmd: `shipyard meid ${addr.me1}` }, ...lines.map((out) => ({ out, tone: "muted" as const }))]} />
    </section>
  );
}

export function NetworkError({ message }: { message: string }) {
  return (
    <div className="card flex flex-col items-start gap-4 p-6 sm:p-8" role="alert">
      <p className="flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-error-text">
        <span className="dot size-1.5" />
        Network error
      </p>
      <h2 className="text-[26px] font-semibold tracking-[-0.025em]">Can&apos;t reach the ME testnet.</h2>
      <p className="max-w-[52ch] text-[15px] leading-relaxed text-muted">{message} Nothing is wrong with the address. ME&apos;s public gateways are slow at times; a retry usually works.</p>
      <div className="flex flex-wrap gap-3">
        <RetryButton />
        <a href="https://www.explorer-testnet.me" target="_blank" rel="noreferrer" className="btn btn-quiet">
          Testnet explorer
          <ExternalIcon className="size-4" />
        </a>
      </div>
    </div>
  );
}

export function InvalidAddress({ input }: { input: string }) {
  return (
    <div className="card p-6 sm:p-8" role="alert">
      <p className="flex items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.14em] text-error-text">
        <span className="dot size-1.5" />
        Invalid address
      </p>
      <h2 className="mt-4 text-[26px] font-semibold tracking-[-0.025em]">That is not an me1 or 0x address.</h2>
      <p className="mt-3 break-all font-mono text-[13.5px] text-muted">{input || "(empty)"}</p>
      <ul className="mt-5 grid gap-1.5 text-[14.5px] text-muted">
        <li>An me1 address is 41 characters and starts with me1.</li>
        <li>A 0x address is 42 characters: 0x and 40 hex digits.</li>
        <li>Both are the same account: Check accepts either.</li>
      </ul>
    </div>
  );
}

export function HubSkeleton() {
  return (
    <div className="card p-5 sm:p-7" aria-busy aria-label="Reading the ME Hub">
      <div className="flex items-start justify-between gap-5">
        <div className="flex-1">
          <Skeleton className="h-2.5 w-40" />
          <Skeleton className="mt-4 h-9 w-[46%]" />
          <Skeleton className="mt-4 h-3.5 w-[70%]" />
        </div>
        <Skeleton className="h-9 w-32 rounded-full" />
      </div>
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="mt-5 flex items-center gap-6 border-t border-line pt-4">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-8 w-[50%] rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function SeesSkeleton() {
  return (
    <div className="grid gap-4" aria-busy aria-label="Reading what contracts see">
      <Skeleton className="h-6 w-56" />
      <Skeleton className="h-[200px] w-full rounded-[3px]" />
    </div>
  );
}
