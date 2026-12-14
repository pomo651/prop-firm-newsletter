import { initBotId } from "botid/client/core";

// BotID challenge headers for the two reader actions (checked in lib/reader.ts).
initBotId({
  protect: [
    { path: "/api/sources/vote", method: "POST" },
    { path: "/api/sources/suggest", method: "POST" },
  ],
});
