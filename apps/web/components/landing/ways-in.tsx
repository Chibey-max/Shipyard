import { CodeLines } from "@/components/shipyard/code-block";
import { tokenize, type Lang } from "@/lib/highlight";
import { WaysInClient } from "./ways-in-client";

const HOLDER = "me1q30g0n5fe3e2lgsxwsdgt8qn44ajjxseehxhzl";

const WAYS: { id: string; label: string; kicker: string; line: React.ReactNode; href: string; title: string; lang: Lang; code: string; highlight: number[] }[] = [
  {
    id: "rust",
    label: "Rust kit",
    kicker: "CosmWasm",
    line: "One call in your execute handler refuses any wallet without an active ME ID at the level you ask for.",
    href: "/docs/rust",
    title: "src/contract.rs",
    lang: "rust",
    highlight: [4],
    code: `use shipyard_me_id::{require_me_id, KycLevel};

pub fn join(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {
    require_me_id(&deps.querier, info.sender.as_str(), KycLevel::One)?;
    // only verified people reach this line
    Ok(Response::new().add_attribute("action", "join"))
}`,
  },
  {
    id: "solidity",
    label: "Solidity kit",
    kicker: "ME's EVM",
    line: (
      <>
        Inherit <code className="ident">MeIdGated</code> and add <code className="ident">onlyMeId</code>. Three signers put the proof in{" "}
        <code className="ident">MeIdRegistry</code>, so your contract can read it.
      </>
    ),
    href: "/docs/solidity",
    title: "src/Poll.sol",
    lang: "solidity",
    highlight: [7],
    code: `import {MeIdGated} from "@shipyard-me/contracts/MeIdGated.sol";
import {IMeIdRegistry} from "@shipyard-me/contracts/IMeIdRegistry.sol";

contract Poll is MeIdGated {
    constructor(IMeIdRegistry r) MeIdGated(r) {}

    function vote(uint8 option) external onlyMeId(1) {
        // one verified person, one vote
    }
}`,
  },
  {
    id: "cli",
    label: "CLI",
    kicker: "Terminal",
    line: "Scaffold a project, look up any ME ID, and deploy to testnet after the tests pass.",
    href: "/docs/cli",
    title: "~/my-dao",
    lang: "bash",
    highlight: [],
    code: `npx create-me-dapp my-dao --template poll
shipyard meid ${HOLDER}
shipyard deploy`,
  },
  {
    id: "mcp",
    label: "AI agents",
    kicker: "MCP server",
    line: "Give Claude Code, Cursor or any MCP client the same tools: ME ID lookups, Doctor and testnet reads.",
    href: "/docs/mcp",
    title: "Claude Code",
    lang: "bash",
    highlight: [],
    code: `claude mcp add shipyard -- npx shipyard-mcp`,
  },
];

export async function WaysIn() {
  const tabs = await Promise.all(
    WAYS.map(async ({ highlight, ...w }) => ({
      ...w,
      body: <CodeLines lines={await tokenize(w.code, w.lang)} highlight={highlight} />,
    })),
  );
  return <WaysInClient tabs={tabs} />;
}
