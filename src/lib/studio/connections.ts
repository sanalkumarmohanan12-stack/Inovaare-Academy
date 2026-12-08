import "server-only";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

// The services that make content. Their keys are in the server's settings (.env), never in the browser.

/** Has `ant auth login` been done on this computer? Its sign-in is kept in Anthropic's settings folder. */
function signedIn() {
  const folder = path.join(
    process.env.ANTHROPIC_CONFIG_DIR || path.join(homedir(), ".config", "anthropic"),
    "credentials",
  );
  try {
    return existsSync(folder) && readdirSync(folder).some((file) => file.endsWith(".json"));
  } catch {
    return false;
  }
}

/** Claude is reached with a key, or with the sign-in of Anthropic's `ant` tool on this computer (CLAUDE_SIGN_IN="on"). */
export const usesClaudeSignIn = () =>
  !process.env.ANTHROPIC_API_KEY && process.env.CLAUDE_SIGN_IN === "on" && signedIn();

/** CLAUDE_SIGN_IN is on, but nobody has signed in with `ant auth login`, so Claude can't be reached. */
export const claudeSignInMissing = () =>
  !process.env.ANTHROPIC_API_KEY && process.env.CLAUDE_SIGN_IN === "on" && !signedIn();
export const usesClaude = () => Boolean(process.env.ANTHROPIC_API_KEY) || usesClaudeSignIn();

/** The HeyGen website's plan pays, through HeyGen's tool on this computer, instead of the API's balance. */
export const usesHeyGenPlan = () => process.env.HEYGEN_CREDITS === "plan";

/** HeyGen's API has its own key and balance, apart from the HeyGen website's credits. */
export const usesHeyGenVoice = () =>
  Boolean((process.env.HEYGEN_API_KEY || usesHeyGenPlan()) && process.env.HEYGEN_VOICE_ID);
export const usesHeyGenVideo = () => usesHeyGenVoice() && Boolean(process.env.HEYGEN_AVATAR_ID);

/** Minutes of instructor video that may be made in a month. Protects the HeyGen balance. */
export const heyGenMinutes = () => Number(process.env.HEYGEN_MAX_MINUTES_PER_MONTH || 30);

export const getConnections = () => ({
  claude: usesClaude(),
  heygenVoice: usesHeyGenVoice(),
  heygenVideo: usesHeyGenVideo(),
});
export type Connections = ReturnType<typeof getConnections>;
