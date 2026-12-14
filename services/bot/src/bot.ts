// Commands and updates (BOT-01 to BOT-05, SIG-03). Built per request: a Worker keeps no state between
// requests, so everything lives in D1.
import { Bot, type Api, type Context, type Filter } from "grammy";
type UserFromGetMe = Awaited<ReturnType<Api["getMe"]>>;
import { WATCH_HELP, describeWatch, parseWatch } from "@shipyard-me/signals";
import { latestDeploy, link, unlink } from "./cli.ts";
import { doctorText, meidText, txText } from "./devtools.ts";
import { apiOptions, type Env } from "./env.ts";
import { challenge, group, onJoinRequest, saveGroup, setChallenge, tell } from "./gate.ts";
import { ASK_ADDRESS, checkTransfer, giveAddress } from "./pass.ts";
import { addWatch, listWatches, removeWatch } from "./watches.ts";

/** Telegram's stand-in sender for an admin posting anonymously as the group. */
const ANONYMOUS_ADMIN = 1087968824;

const HELP = [
  "<b>Shipyard bot</b> for ME Network (testnet)",
  "",
  "<b>Developers</b>",
  "/meid &lt;address&gt;  an address's ME ID and level",
  "/tx &lt;hash&gt;  a transaction, Cosmos or EVM hash",
  "/doctor &lt;error&gt;  what an ME error means and how to fix it",
  "/deploy  your latest deploy, from the linked CLI",
  "/link &lt;code&gt;  pair with shipyard login --telegram",
  "",
  "<b>Chain alerts</b>",
  WATCH_HELP.replace(/</g, "&lt;").replace(/>/g, "&gt;"),
  "/watches  what this chat watches",
  "",
  "<b>Group admins</b>",
  "/gate on | off  admit only people with an ME ID",
  "/gate level 1 | 2  the ME ID level to require",
  "/allow  let members announce here with shipyard announce",
  "/status  the gate and seats",
].join("\n");

const isGroup = (ctx: Context) => ctx.chat?.type === "group" || ctx.chat?.type === "supergroup";

async function isAdmin(ctx: Context): Promise<boolean> {
  if (!isGroup(ctx) || !ctx.from) return false;
  if (ctx.from.id === ANONYMOUS_ADMIN && ctx.msg?.sender_chat?.id === ctx.chat!.id) return true;
  try {
    const m = await ctx.getChatMember(ctx.from.id);
    return m.status === "administrator" || m.status === "creator";
  } catch {
    return false;
  }
}

const html = { parse_mode: "HTML" as const, link_preview_options: { is_disabled: true } };

export function makeBot(env: Env, origin: string, botInfo?: UserFromGetMe): Bot {
  const bot = new Bot(env.TELEGRAM_BOT_TOKEN, { ...(botInfo ? { botInfo } : {}), client: apiOptions(env) });

  bot.command(["start", "help"], (ctx) => ctx.reply(HELP, html));

  // ------------------------------------------------------------------ the gate (BOT-01, BOT-02)

  bot.on("chat_join_request", async (ctx) => {
    const r = ctx.chatJoinRequest;
    await onJoinRequest(env, ctx.api, origin, { chatId: r.chat.id, title: r.chat.title ?? "the group", userId: r.from.id, userChatId: r.user_chat_id });
  });

  bot.on("my_chat_member", async (ctx) => {
    const c = ctx.myChatMember.chat;
    if ((c.type === "group" || c.type === "supergroup") && ["member", "administrator"].includes(ctx.myChatMember.new_chat_member.status)) await saveGroup(env, c.id, c.title);
  });

  // Someone left or was removed: their seat goes, so the ME ID may join again later.
  bot.on("chat_member", async (ctx) => {
    const m = ctx.chatMember;
    if (m.new_chat_member.status === "left" || m.new_chat_member.status === "kicked") {
      await env.DB.prepare("DELETE FROM seats WHERE chat_id = ? AND tg_user = ?").bind(m.chat.id, m.new_chat_member.user.id).run();
    }
  });

  bot.callbackQuery(/^(pass|sent):([0-9a-f]{32})$/, async (ctx) => {
    const ch = await challenge(env, ctx.match[2]!);
    if (!ch || ch.tg_user !== ctx.from.id || !["open", "address", "transfer"].includes(ch.status)) {
      await ctx.answerCallbackQuery({ text: "This request has closed. Ask to join the group again.", show_alert: true });
      return;
    }
    if (ctx.match[1] === "pass") {
      if (ch.status === "transfer") {
        await ctx.answerCallbackQuery({ text: "Send the transfer shown above, or send a different me1 address to start over.", show_alert: true });
        return;
      }
      await setChallenge(env, ch.id, { method: "pass", status: "address" });
      await ctx.answerCallbackQuery({ text: "Now send your me1 address in this chat." });
      // edit the message in place: a new message can be refused before the person has started the bot
      await ctx
        .editMessageText(ASK_ADDRESS, { reply_markup: { inline_keyboard: [[{ text: "Use MetaMask or Keplr instead", url: `${origin}/v/${ch.id}` }]] } })
        .catch(() => tell(ctx.api, ch.tg_user, ASK_ADDRESS));
      return;
    }
    await ctx.answerCallbackQuery({ text: ch.status === "transfer" ? "Checking the chain..." : "Send your me1 address first." });
    if (ch.status === "transfer") await checkTransfer(env, ctx.api, ch, true);
  });

  // ------------------------------------------------------------------ group admins (BOT-03)

  bot.command("gate", async (ctx) => {
    if (!isGroup(ctx)) return ctx.reply("Run /gate in the group you want to gate.");
    if (!(await isAdmin(ctx))) return ctx.reply("Only group admins can change the gate.");
    await saveGroup(env, ctx.chat.id, ctx.chat.title ?? "");
    const [word, n] = ctx.match.trim().toLowerCase().split(/\s+/);
    if (word === "on") {
      const me = await ctx.getChatMember(ctx.me.id).catch(() => null);
      if (!me || me.status !== "administrator" || !me.can_invite_users) return ctx.reply("Make me an admin with the \"Invite users via link\" right first, then run /gate on again.");
      await env.DB.prepare("UPDATE groups SET gate_on = 1 WHERE chat_id = ?").bind(ctx.chat.id).run();
      const g = await group(env, ctx.chat.id);
      return ctx.reply(`Gate on: level ${g?.min_level ?? 1} or higher. Now turn on join requests: group settings, Invite links, "Request admin approval" (or make the group public with "Approve new members"). I message each person who asks and approve or decline within 10 minutes.`);
    }
    if (word === "off") {
      await env.DB.prepare("UPDATE groups SET gate_on = 0 WHERE chat_id = ?").bind(ctx.chat.id).run();
      return ctx.reply("Gate off. Join requests are now for admins to approve by hand. Existing seats stay.");
    }
    if (word === "level" && (n === "1" || n === "2")) {
      await env.DB.prepare("UPDATE groups SET min_level = ? WHERE chat_id = ?").bind(Number(n), ctx.chat.id).run();
      return ctx.reply(`New members now need ME ID level ${n} or higher (1 = real person, 2 = advanced). Members already in keep their seats until the daily re-check.`);
    }
    return ctx.reply("Usage: /gate on, /gate off, /gate level 1 or /gate level 2");
  });

  bot.command(["allow", "disallow"], async (ctx) => {
    if (!isGroup(ctx)) return ctx.reply("Run this in the group.");
    if (!(await isAdmin(ctx))) return ctx.reply("Only group admins can change this.");
    await saveGroup(env, ctx.chat.id, ctx.chat.title ?? "");
    const on = ctx.message?.text?.startsWith("/allow") ? 1 : 0;
    await env.DB.prepare("UPDATE groups SET allowed = ? WHERE chat_id = ?").bind(on, ctx.chat.id).run();
    return ctx.reply(on ? `Announcements allowed. Admins of this group who linked the CLI can post with: shipyard announce --group "${ctx.chat.title}" "<text>" (at most one a minute). /disallow stops it.` : "Announcements stopped for this group.");
  });

  bot.command("status", async (ctx) => {
    if (!isGroup(ctx)) return ctx.reply("Run /status in a group.");
    if (!(await isAdmin(ctx))) return ctx.reply("Only group admins can see the status.");
    await saveGroup(env, ctx.chat.id, ctx.chat.title ?? "");
    const g = await group(env, ctx.chat.id);
    const count = async (sql: string) => (await env.DB.prepare(sql).bind(ctx.chat.id).first<{ n: number }>())?.n ?? 0;
    const [seats, pending, watches] = await Promise.all([count("SELECT COUNT(*) AS n FROM seats WHERE chat_id = ?"), count("SELECT COUNT(*) AS n FROM requests WHERE chat_id = ?"), count("SELECT COUNT(*) AS n FROM watches WHERE chat_id = ?")]);
    return ctx.reply(
      [
        `Gate: ${g?.gate_on ? `on, ME ID level ${g.min_level}+` : "off"}`,
        `Verified seats: ${seats}`,
        `Waiting to prove: ${pending}`,
        `Announcements: ${g?.allowed ? "allowed" : "not allowed"}`,
        `Chain watches: ${watches}`,
        "Network: ME testnet",
      ].join("\n"),
    );
  });

  // ------------------------------------------------------------------ developers (BOT-04, BOT-05)

  const answer = (run: (arg: string) => Promise<string>) => async (ctx: Context & { match: string }) => {
    await ctx.replyWithChatAction("typing").catch(() => {});
    try {
      await ctx.reply(await run(ctx.match), html);
    } catch (e) {
      await ctx.reply(`The ME testnet did not answer (${(e as Error).message.slice(0, 120)}). Try again in a minute.`);
    }
  };
  bot.command("meid", answer(meidText));
  bot.command("tx", answer(txText));
  bot.command("doctor", answer((a) => doctorText(a, env.DOCTOR_URL)));
  bot.command("deploy", async (ctx) => {
    if (!ctx.from) return;
    const r = await latestDeploy(env, ctx.from.id);
    return ctx.reply(r ?? "No deploy reported yet. Link the CLI with shipyard login --telegram, then run shipyard deploy.", { link_preview_options: { is_disabled: true } });
  });
  bot.command("link", async (ctx) => {
    if (ctx.chat.type !== "private") return ctx.reply("Send /link to me in a private chat, so your code stays yours.");
    return ctx.reply(await link(env, ctx.from!.id, ctx.match));
  });
  bot.command("unlink", async (ctx) => {
    if (ctx.chat.type !== "private" || !ctx.from) return;
    return ctx.reply((await unlink(env, ctx.from.id)) ? "Unlinked. Run shipyard login --telegram to link again." : "This chat is not linked.");
  });

  // ------------------------------------------------------------------ chain alerts (SIG-03)

  const mayWatch = async (ctx: Context) => ctx.chat?.type === "private" || (await isAdmin(ctx));
  bot.command("watch", async (ctx) => {
    if (!(await mayWatch(ctx))) return ctx.reply("In groups, only admins set watches.");
    const p = parseWatch(ctx.match);
    if ("error" in p) return ctx.reply(p.error);
    const r = await addWatch(env, ctx.chat.id, p.watch);
    return ctx.reply(r === "added" ? `Watching ${describeWatch(p.watch)}. Alerts come within about a minute of the block.` : r === "exists" ? "Already watching that." : "This chat has 20 watches, the most it can have. /unwatch one first.");
  });
  bot.command("unwatch", async (ctx) => {
    if (!(await mayWatch(ctx))) return ctx.reply("In groups, only admins change watches.");
    const arg = ctx.match.trim();
    if (arg.toLowerCase() === "all") return ctx.reply(`Stopped ${await removeWatch(env, ctx.chat.id, "all")} watches.`);
    const p = parseWatch(arg);
    if ("error" in p) return ctx.reply(p.error);
    return ctx.reply((await removeWatch(env, ctx.chat.id, p.watch)) ? `Stopped watching ${describeWatch(p.watch)}.` : "Not watching that. /watches lists what this chat watches.");
  });
  bot.command("watches", async (ctx) => {
    const list = await listWatches(env, ctx.chat.id);
    return ctx.reply(list.length ? ["This chat watches:", ...list.map((w) => `- ${describeWatch(w)}`)].join("\n") : `Nothing yet.\n${WATCH_HELP}`);
  });

  // ------------------------------------------------------------------ ME Pass address, sent as plain text

  bot.on("message:text", async (ctx: Filter<Context, "message:text">) => {
    if (ctx.chat.type !== "private" || ctx.msg.text.startsWith("/")) return;
    const ch = await env.DB.prepare("SELECT * FROM challenges WHERE tg_user = ? AND status IN ('address', 'transfer') AND method = 'pass' ORDER BY issued_at DESC LIMIT 1")
      .bind(ctx.from.id)
      .first<Parameters<typeof giveAddress>[2]>();
    if (ch) return giveAddress(env, ctx.api, ch, ctx.msg.text);
    return ctx.reply("Send /help to see what I can do.");
  });

  bot.catch((e) => console.log(JSON.stringify({ event: "update_failed", message: String(e.error instanceof Error ? e.error.message : e.error).slice(0, 200) })));
  return bot;
}
