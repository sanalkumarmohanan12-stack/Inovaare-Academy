import "server-only";

// The twins' voice for live answers, which can't be recorded in advance. It comes from ElevenLabs,
// with a voice of the twins' own: never ELEVENLABS_VOICE_ID, which is Sanal's voice for the lessons.
// Without ElevenLabs, Azure Speech can speak instead, and without either the browser's voice does.

/** Jessica, a premade ElevenLabs voice: playful, bright and warm. TWINS_VOICE_ID chooses another. */
const TWINS_VOICE = "cgSgspJ2msm6clMCkdW9";
/** ElevenLabs' fast model, so the twins start speaking quickly. */
const TWINS_MODEL = "eleven_flash_v2_5";
const AZURE_VOICE = "en-US-AvaNeural";
export const MAX_SPOKEN = 600;

const usesElevenLabs = () => Boolean(process.env.ELEVENLABS_API_KEY);
const usesAzure = () => Boolean(process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION);

/** Without a key, the twins speak with the browser's voice. */
export const hasVoice = () => usesElevenLabs() || usesAzure();

/** Spellings that make the voice say our words correctly, as in scripts/record-narration.py. */
const SPELLINGS: [RegExp, string][] = [
  [/Inovaare/g, "Innov air"],
  [/\bApex\b/g, "Ay-pex"],
  [/\bPre-Del\b/g, "Pre-Dell"],
  [/\bDO Task\b/g, "D.O. Task"],
  [/\bCAP(s?)\b/g, "cap$1"],
  [/ – /g, ", "],
];

const XML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

/** The text as an MP3, while it is being made. */
export async function speakText(text: string, signal: AbortSignal) {
  const spoken = SPELLINGS.reduce((said, [word, say]) => said.replace(word, say), text);
  const wait = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
  const response = usesElevenLabs()
    ? await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${process.env.TWINS_VOICE_ID || TWINS_VOICE}/stream?output_format=mp3_44100_128`,
        {
          method: "POST",
          headers: {
            "xi-api-key": process.env.ELEVENLABS_API_KEY!,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: spoken,
            model_id: process.env.TWINS_VOICE_MODEL || TWINS_MODEL,
            // A little lively, like the twins, but steady enough to stay clear.
            voice_settings: {
              stability: 0.45,
              similarity_boost: 0.75,
              style: 0.2,
              use_speaker_boost: true,
            },
          }),
          signal: wait,
        },
      )
    : await fetch(
        `https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`,
        {
          method: "POST",
          headers: {
            "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY!,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
            "User-Agent": "training-app",
          },
          body: `<speak version="1.0" xml:lang="en-US"><voice name="${AZURE_VOICE}">${spoken
            // Characters that XML doesn't allow.
            .replace(/[^\t\n\r -퟿-�\u{10000}-\u{10FFFF}]/gu, " ")
            .replace(/[&<>]/g, (c) => XML[c])}</voice></speak>`,
          signal: wait,
        },
      );
  if (!response.ok || !response.body) {
    throw new Error(
      `${usesElevenLabs() ? "ElevenLabs" : "Azure Speech"} answered ${response.status}`,
    );
  }
  return response.body;
}
