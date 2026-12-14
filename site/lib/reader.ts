import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { checkBotId } from "botid/server";

// Readers vote and suggest sources without an account. We store only salted hashes of a
// browser cookie and of the network address, never the raw values.
const COOKIE = "ft_reader";

const hash = (v: string) => {
  const salt = process.env.VOTE_SALT;
  if (!salt) throw new Error("VOTE_SALT not set");
  return createHash("sha256").update(`${salt}:${v}`).digest("hex");
};

export async function readerIds() {
  const jar = await cookies();
  let id = jar.get(COOKIE)?.value;
  if (!id) {
    id = randomUUID();
    jar.set(COOKIE, id, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 365 });
  }
  const h = await headers();
  const ip = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  return { voter: hash(`reader:${id}`), ip: hash(`ip:${ip}`) };
}

// BotID (Vercel, basic level). Locally it always answers "human".
export async function isBot() {
  const { isBot } = await checkBotId();
  return isBot;
}
