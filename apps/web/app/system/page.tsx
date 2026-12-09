import type { Metadata } from "next";
import { AddressChip } from "@/components/shipyard/address-chip";
import { Callout } from "@/components/shipyard/callout";
import { Certificate } from "@/components/shipyard/certificate";
import { CodeBlock, CodeDiff, CodeTabs } from "@/components/shipyard/code-block";
import { LevelBadge } from "@/components/shipyard/level-badge";
import { LiveCounter } from "@/components/shipyard/live-counter";
import { NetworkPill } from "@/components/shipyard/network-pill";
import { SignerTrio } from "@/components/shipyard/signer-trio";
import { CertificateSkeleton, RowSkeleton } from "@/components/shipyard/skeletons";
import { SourceCard } from "@/components/shipyard/source-card";
import { StepCard } from "@/components/shipyard/step-card";
import { TerminalBlock } from "@/components/shipyard/terminal-block";
import { TxLink } from "@/components/shipyard/tx-link";
import { WalletPicker } from "@/components/shipyard/wallet-picker";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { cn } from "@/lib/utils";
import { BlockHeightCounter, DetectedWallets, SignerTrioDemo, ToastButtons } from "./demos";

export const metadata: Metadata = { title: "System", robots: { index: false } };

/* Real ME testnet records from evidence/ (testnet-reads.txt, deployments-evm.json). */
const ACTIVE_L2 = "me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl";
const ACTIVE_L2_EVM = "0x045e87cE89CC72AFA206741A859c13Ad7B291a19";
const SEND_TX = "371A6A8A619149DDE267F185BD291397A59192397B9DC2DB4825E07F35277331";
const REGISTRY_DEPLOY_TX = "E1F171F4FB25300B0D3B21F9A6F5538F125768A1ADBAC5BC6C9FDF04D728A94E";
const REGISTRY_DEPLOYED = "2026-12-08T18:55:11Z";
const PLUS_30_DAYS = "2027-01-07T18:55:11Z";

const COMPONENTS = [
  ["nav", "Nav"],
  ["footer", "Footer"],
  ["theme-toggle", "Theme toggle"],
  ["network-pill", "Network pill"],
  ["address-chip", "Address chip"],
  ["level-badge", "Level badge"],
  ["certificate", "ME ID certificate"],
  ["step-card", "Step card"],
  ["wallet-picker", "Wallet picker"],
  ["signer-trio", "Signer trio"],
  ["tx-link", "Transaction link"],
  ["terminal", "Terminal block"],
  ["code-block", "Code block"],
  ["live-counter", "Live counter"],
  ["source-card", "Source card"],
  ["callout", "Callout"],
] as const;

export default function SystemPage() {
  return (
    <div className="container-x pt-32 sm:pt-36">
      <header className="max-w-[760px]">
        <p className="eyebrow">
          <span className="eyebrow-index">WEB-01</span>
          <span className="eyebrow-rule" />
          Component reference
        </p>
        <h1 className="page-title mt-5">System</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted">
          The sixteen shared components from the design brief, each in every state it has, plus toasts and loading shapes. Switch the theme in the nav to check both.
          Addresses and hashes are real ME testnet records from the repo&apos;s evidence folder.
        </p>
      </header>

      <div className="mt-14 grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-14">
        <nav aria-label="Components" className="hidden lg:block">
          <ol className="sticky top-28 space-y-0.5 border-l border-line">
            {COMPONENTS.map(([id, name], i) => (
              <li key={id}>
                <a href={`#${id}`} className="-ml-px flex gap-3 border-l border-transparent py-1.5 pl-4 text-[13.5px] text-muted transition-colors hover:border-accent hover:text-text">
                  <span className="w-5 font-mono text-[11px] leading-[1.9] text-muted/70">{String(i + 1).padStart(2, "0")}</span>
                  {name}
                </a>
              </li>
            ))}
            <li>
              <a href="#toasts" className="-ml-px flex gap-3 border-l border-transparent py-1.5 pl-4 text-[13.5px] text-muted transition-colors hover:border-accent hover:text-text">
                <span className="w-5 font-mono text-[11px] leading-[1.9] text-muted/70">+</span>
                Toasts and loading
              </a>
            </li>
          </ol>
        </nav>

        <div className="min-w-0">
          <Board id="nav" n={1} title="Nav" usedOn="All pages" note="Live at the top of this page. Scroll down and it slides away; scroll up and it comes back. It is clear over dark art and a solid band over pages. Connect wallet never sits here: it appears on Verify and the demo only.">
            <Spec
              rows={[
                ["Height", "86 u (1 u = 1 px on a 1440 x 810 frame)"],
                ["Links", "uppercase, 12.5 u, 80 u apart; they drop in one by one on the landing"],
                ["Hide", "translateY on scroll down past 96 px, back on scroll up or focus"],
                ["Phones", "links move to a second row; the menu panel holds network, theme, GitHub, Get started"],
              ]}
            />
          </Board>

          <Board id="footer" n={2} title="Footer" usedOn="All pages" note="Four columns (Build, Tools, Community, Network) and the bottom line, at the end of this page. The title block in its corner carries the network's real constants.">
            <Spec
              rows={[
                ["Columns", "Build · Tools · Community · Network"],
                ["Bottom line", "Built for ME Network, MetaEarth Hackathon 2026: HARBOR, theme toggle"],
              ]}
            />
          </Board>

          <Board id="theme-toggle" n={3} title="Theme toggle" usedOn="Nav, footer" note="A sliding switch with a sun and a moon. Dark is the default. The choice is saved and applied before the first paint, so pages never flash.">
            <div className="flex items-center gap-4">
              <ThemeToggle />
              <span className="text-[14px] text-muted">Try it: every board on this page follows.</span>
            </div>
          </Board>

          <Board id="network-pill" n={4} title="Network pill" usedOn="Nav, Check, Verify" note="Polls /api/network every 30 seconds while the tab is visible. Hover or focus for the chain IDs and the latest block.">
            <States>
              <State label="Live now">
                <NetworkPill />
              </State>
              <State label="Checking">
                <NetworkPill state="loading" />
              </State>
              <State label="Answering">
                <NetworkPill state={{ status: "ok", chainId: "mechain_400-1", evmChainId: 400, height: null, blockTime: null, latencyMs: null, checkedAt: REGISTRY_DEPLOYED }} />
              </State>
              <State label="Slow">
                <NetworkPill state={{ status: "slow", chainId: "mechain_400-1", evmChainId: 400, height: null, blockTime: null, latencyMs: null, checkedAt: REGISTRY_DEPLOYED }} />
              </State>
              <State label="Unreachable">
                <NetworkPill state={{ status: "down", chainId: "mechain_400-1", evmChainId: 400, height: null, blockTime: null, latencyMs: null, checkedAt: REGISTRY_DEPLOYED }} />
              </State>
              <State label="Compact">
                <NetworkPill compact />
              </State>
            </States>
          </Board>

          <Board id="address-chip" n={5} title="Address chip" usedOn="Everywhere" note="Shortened in the middle. The swap icon shows the other form of the same 20 bytes; the explorer link always opens the me1 form because the explorer does not resolve 0x.">
            <States>
              <State label="me1">
                <AddressChip address={ACTIVE_L2} />
              </State>
              <State label="0x">
                <AddressChip address={ACTIVE_L2_EVM} />
              </State>
              <State label="Full">
                <AddressChip address={ACTIVE_L2} full />
              </State>
              <State label="Invalid">
                <AddressChip address="me1q30g0n5fe3e2lgsxwsdg" />
              </State>
            </States>
          </Board>

          <Board id="level-badge" n={6} title="Level badge" usedOn="Check, Verify, demo" note="One scale: Unverified in grey outline, L1 Real person in accent outline, L2 Advanced in solid accent.">
            <States>
              {[0, 1, 2].map((l) => (
                <State key={l} label={`Level ${l}`}>
                  <div className="flex items-center gap-3">
                    <LevelBadge level={l} />
                    <LevelBadge level={l} size="lg" />
                  </div>
                </State>
              ))}
            </States>
          </Board>

          <Board
            id="certificate"
            n={7}
            title="ME ID certificate"
            usedOn="Landing, Verify, Check, demo"
            note="The signature object: the proof drawn as a ship's classification certificate. The holder is a real L2 testnet ME ID. Until the attester records the first proof, the dates and the registry link use the registry deploy of 8 Dec 2026. Proofs last 30 days."
          >
            <div className="grid gap-8 xl:grid-cols-2">
              <State label="Valid">
                <Certificate holder={ACTIVE_L2} level={2} issuedAt={REGISTRY_DEPLOYED} expiresAt={PLUS_30_DAYS} signers={{ agreed: 2, total: 3 }} txHash={REGISTRY_DEPLOY_TX} state="valid" />
              </State>
              <State label="Expired">
                <Certificate holder={ACTIVE_L2} level={2} issuedAt="2026-11-08T18:55:11Z" expiresAt={REGISTRY_DEPLOYED} signers={{ agreed: 2, total: 3 }} txHash={REGISTRY_DEPLOY_TX} state="expired" />
              </State>
              <State label="Revoked">
                <Certificate holder={ACTIVE_L2} level={1} issuedAt={REGISTRY_DEPLOYED} expiresAt={PLUS_30_DAYS} signers={{ agreed: 3, total: 3 }} txHash={REGISTRY_DEPLOY_TX} state="revoked" />
              </State>
              <State label="Loading">
                <CertificateSkeleton />
              </State>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              <State label="Compact, valid">
                <Certificate size="compact" holder={ACTIVE_L2} level={1} issuedAt={REGISTRY_DEPLOYED} expiresAt={PLUS_30_DAYS} signers={{ agreed: 2, total: 3 }} state="valid" />
              </State>
              <State label="Compact, expired">
                <Certificate size="compact" holder={ACTIVE_L2} level={2} issuedAt="2026-11-08T18:55:11Z" expiresAt={REGISTRY_DEPLOYED} signers={{ agreed: 2, total: 3 }} state="expired" />
              </State>
              <State label="Compact, revoked">
                <Certificate size="compact" holder={ACTIVE_L2} level={1} issuedAt={REGISTRY_DEPLOYED} expiresAt={PLUS_30_DAYS} signers={{ agreed: 2, total: 3 }} state="revoked" />
              </State>
            </div>
          </Board>

          <Board id="step-card" n={8} title="Step card" usedOn="Verify, demo" note="Done, active, waiting and error. The body opens for the active step and for an error.">
            <div className="grid max-w-[640px] gap-3">
              <StepCard n={1} title="Connect" description="MetaMask connected on chain 400." state="done" />
              <StepCard n={2} title="Find your ME ID" description="Shipyard read the ME Hub: L2 Advanced, active." state="done" />
              <StepCard n={3} title="Prove it's your wallet" description="Sign a message. It is free and moves no MEC." state="active">
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className="btn btn-primary">
                    Sign the message
                  </button>
                  <span className="text-[13.5px] text-muted">Your wallet opens a signing window.</span>
                </div>
              </StepCard>
              <StepCard n={4} title="Signers check" description="Three signers read your ME ID; two must agree." state="waiting" />
              <StepCard n={3} title="Prove it's your wallet" description="Signature rejected. Nothing was sent." state="error">
                <button type="button" className="btn btn-quiet btn-sm">
                  Try again
                </button>
              </StepCard>
            </div>
          </Board>

          <Board id="wallet-picker" n={9} title="Wallet picker" usedOn="Verify, demo, Templates" note="MetaMask and Keplr are detected in this browser. ME Pass is a phone app, so it is always offered: its proof is a small testnet transfer.">
            <div className="grid gap-8 xl:grid-cols-2">
              <State label="Detected in this browser">
                <DetectedWallets />
              </State>
              <State label="Nothing installed">
                <WalletPicker installed={{ metamask: false, keplr: false, mepass: true }} />
              </State>
            </div>
            <div className="mt-6 max-w-[560px]">
              <State label="Loading">
                <div className="grid gap-2">
                  <RowSkeleton />
                  <RowSkeleton />
                  <RowSkeleton />
                </div>
              </State>
            </div>
          </Board>

          <Board id="signer-trio" n={10} title="Signer trio" usedOn="Verify, Landing" note="Three independent signers; the proof is signed when two agree.">
            <div className="grid gap-8 xl:grid-cols-2">
              <State label="Playing">
                <SignerTrioDemo />
              </State>
              <div className="grid gap-8">
                <State label="One answered">
                  <SignerTrio
                    signers={[
                      { name: "Signer 1", state: "agreed" },
                      { name: "Signer 2", state: "checking" },
                      { name: "Signer 3", state: "idle" },
                    ]}
                  />
                </State>
                <State label="Signer service down">
                  <SignerTrio
                    signers={[
                      { name: "Signer 1", state: "agreed" },
                      { name: "Signer 2", state: "offline" },
                      { name: "Signer 3", state: "offline" },
                    ]}
                  />
                </State>
              </div>
            </div>
          </Board>

          <Board id="tx-link" n={11} title="Transaction link" usedOn="Everywhere" note="The confirmed hash is a real MsgSend on ME testnet (block 5,725,680). The explorer opens Cosmos hashes; EVM transactions are resolved to theirs first.">
            <States>
              <State label="Pending">
                <TxLink hash={SEND_TX} status="pending" />
              </State>
              <State label="Confirmed">
                <TxLink hash={SEND_TX} status="confirmed" />
              </State>
              <State label="Failed">
                <TxLink hash={SEND_TX} status="failed" />
              </State>
            </States>
          </Board>

          <Board id="terminal" n={12} title="Terminal block" usedOn="Every page" note="Types its commands when it scrolls into view. Copy takes the commands only. The output below is a real run from the repo's evidence.">
            <div className="max-w-[720px]">
              <TerminalBlock
                title="~/my-dao"
                lines={[
                  { cmd: "npx create-me-app my-dao --template poll" },
                  { out: "Created my-dao with the poll template", tone: "ok" },
                  { cmd: `shipyard meid ${ACTIVE_L2}` },
                  { out: "ME ID   L2 Advanced" },
                  { out: "Status  active" },
                  { out: `0x      ${ACTIVE_L2_EVM}` },
                ]}
              />
            </div>
          </Board>

          <Board id="code-block" n={13} title="Code block" usedOn="Docs, Templates, Doctor" note="Tabs, copy, highlighted lines, and a before and after diff. Highlighting runs on the server and follows the theme.">
            <div className="grid gap-8">
              <State label="Tabs, line 4 highlighted">
                <CodeTabs
                  tabs={[
                    {
                      label: "Rust",
                      lang: "rust",
                      title: "src/contract.rs",
                      highlight: [4],
                      code: `use shipyard_me_id::{require_me_id, KycLevel};

pub fn join(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {
    require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?;
    // only verified people reach this line
    Ok(Response::new().add_attribute("action", "join"))
}`,
                    },
                    {
                      label: "Solidity",
                      lang: "solidity",
                      title: "src/Poll.sol",
                      highlight: [7],
                      code: `import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";
import {IMeIdRegistry} from "@shipyard-me/contracts/IMeIdRegistry.sol";

contract Poll is MeIdGated {
    constructor(IMeIdRegistry registry) MeIdGated(registry) {}

    function vote(uint8 option) external onlyMeId(1) {
        // one verified person, one vote
    }
}`,
                    },
                    { label: "CLI", lang: "bash", code: `npx create-me-app my-dao --template poll\nshipyard meid ${ACTIVE_L2}\nshipyard deploy --testnet` },
                    { label: "MCP", lang: "bash", code: "claude mcp add shipyard -- npx shipyard-mcp" },
                  ]}
                />
              </State>
              <div className="grid gap-8 xl:grid-cols-2">
                <State label="Before and after">
                  <CodeDiff
                    lang="typescript"
                    title="send.ts"
                    before={`import { parseUnits } from "viem";\n\nconst amount = parseUnits("1.5", 18);\nawait send(to, amount, "umec");`}
                    after={`import { mecToUmec } from "@shipyard-me/sdk";\n\nconst amount = mecToUmec("1.5"); // 150,000,000 umec\nawait send(to, amount, "umec");`}
                  />
                </State>
                <State label="Single file">
                  <CodeBlock lang="json" title=".cursor/mcp.json" code={`{\n  "mcpServers": {\n    "shipyard": { "command": "npx", "args": ["shipyard-mcp"] }\n  }\n}`} />
                </State>
              </div>
            </div>
          </Board>

          <Board id="live-counter" n={14} title="Live counter" usedOn="Landing" note="Never a made-up number: with no data it shows its loading shape and says it is waiting. The live example reads the testnet's block height.">
            <div className="grid gap-4 sm:grid-cols-3">
              <BlockHeightCounter />
              <LiveCounter label="Proofs issued" value={null} />
              <LiveCounter label="Errors fixed by Doctor" value={null} error="stats service unreachable" />
            </div>
          </Board>

          <Board id="source-card" n={15} title="Source card" usedOn="Doctor" note="Points at the exact file Doctor read.">
            <div className="grid gap-3 md:grid-cols-2">
              <SourceCard repo="openmetaearth/me-hub" path="app/keepers/wasm_me_query.go" line="Stargate allow list" href="https://github.com/openmetaearth/me-hub/blob/main/app/keepers/wasm_me_query.go" />
              <SourceCard repo="Chibey-max/Shipyard" path="docs/findings.md" line="Section 2" href="https://github.com/Chibey-max/Shipyard/blob/main/docs/findings.md" />
            </div>
          </Board>

          <Board id="callout" n={16} title="Callout" usedOn="Docs, Doctor" note="Tip, warning, and the ME trap: mistakes ME's own docs lead people into.">
            <div className="grid max-w-[720px] gap-3">
              <Callout kind="tip" title="Check any wallet without connecting">
                Paste an me1 or 0x address into Check. Both forms are the same account.
              </Callout>
              <Callout kind="warning" title="Proofs expire after 30 days">
                Contracts stop accepting a proof once it expires. Send people back to Verify to renew it.
              </Callout>
              <Callout kind="trap" title="MEC has 8 decimals, not 18">
                1 MEC is <code>100,000,000 umec</code>. Never use <code>parseEther</code> or <code>formatEther</code> for MEC.
              </Callout>
            </div>
          </Board>

          <Board id="toasts" n={17} title="Toasts and loading" usedOn="Everywhere" note="One toast per tone, with the brief's copy. Loading states are skeletons shaped like the final card, never a spinner on its own.">
            <ToastButtons />
          </Board>
        </div>
      </div>
    </div>
  );
}

function Board({ id, n, title, usedOn, note, children }: { id: string; n: number; title: string; usedOn: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line py-12 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="font-mono text-[12px] text-accent-text">C.{String(n).padStart(2, "0")}</span>
        <h2 className="text-[26px] font-semibold tracking-[-0.03em]">{title}</h2>
        <span className="mono-label ml-auto">{usedOn}</span>
      </div>
      {note && <p className="mt-2 max-w-[68ch] text-[15px] leading-relaxed text-muted">{note}</p>}
      <div className="bp-grid mt-6 rounded-[3px] border border-line p-3 sm:p-8">{children}</div>
    </section>
  );
}

function States({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-x-8 gap-y-6">{children}</div>;
}

function State({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="mono-label mb-2.5">{label}</p>
      {children}
    </div>
  );
}

function Spec({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-[140px_1fr]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="mono-label pt-0.5">{k}</dt>
          <dd className="text-[14.5px]">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
