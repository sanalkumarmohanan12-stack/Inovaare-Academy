import "server-only";

// NOVI's voice for what can't be recorded in advance. It is the voice of the lessons' recordings
// (see scripts/record-narration.py), from Azure Speech.

const VOICE = "en-US-AvaNeural";
export const MAX_SPOKEN = 600;

/** Without a key, NOVI speaks with the browser's voice. */
export const hasVoice = () =>
  Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);

/** Spellings that make the voice say our words correctly, as in scripts/record-narration.py. */
const SPELLINGS: [RegExp, string][] = [
  [/Inovaare/g, "Innov air"],
  [/Elavate/g, "Elevate"],
  [/\bNOVI\b/g, "Novee"],
  [/\bPre-Del\b/g, "Pre-Dell"],
  [/\bDO Task\b/g, "D.O. Task"],
  [/\bCAP(s?)\b/g, "cap$1"],
  [/ – /g, ", "],
];

const XML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

/** The text as an MP3, while it is being made. */
export async function speakText(text: string, signal: AbortSignal) {
  const spoken = SPELLINGS.reduce((said, [word, say]) => said.replace(word, say), text)
    // Characters that XML doesn't allow.
    .replace(/[^\t\n\r -퟿-�\u{10000}-\u{10FFFF}]/gu, " ")
    .replace(/[&<>]/g, (c) => XML[c]);
  const response = await fetch(
    `https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      headers: {
        "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY!,
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
        "User-Agent": "training-app",
      },
      body: `<speak version="1.0" xml:lang="en-US"><voice name="${VOICE}">${spoken}</voice></speak>`,
      signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    },
  );
  if (!response.ok || !response.body) throw new Error(`Azure Speech answered ${response.status}`);
  return response.body;
}
