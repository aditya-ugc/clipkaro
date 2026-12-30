#!/usr/bin/env python3
"""Replacement for /opt/hatch/bin/tts (hosted clipkaro).

privileged.ts dubVoice calls:
  tts speak --output line.mp3 --voice <id> --language hi|en
            --speed <percent, e.g. 100> --timeout-secs 25 --text "<line>"

Voice ids used by the app:
  avocado_v2:MAI_01_hi_in_1021f742  Hindi female
  avocado_v2:MAI_03_hi_in_c8f8aaaf  Hindi male
  avocado_v2:MAI_01                 English female
  avocado_v2:MAI_03                 English male

Mapped to Microsoft edge-tts neural voices (free, no key):
  Hindi female   hi-IN-SwaraNeural
  Hindi male     hi-IN-MadhurNeural
  English female en-IN-NeerjaNeural
  English male   en-IN-PrabhatNeural
"""
import argparse
import asyncio
import os
import sys

VOICES = {
    ("hi", "female"): "hi-IN-SwaraNeural",
    ("hi", "male"): "hi-IN-MadhurNeural",
    ("en", "female"): "en-IN-NeerjaNeural",
    ("en", "male"): "en-IN-PrabhatNeural",
}


def pick_voice(voice_id: str, language: str) -> str:
    lang = "hi" if (language or "").lower().startswith("hi") or "_hi_" in voice_id else "en"
    # MAI_01 = female, MAI_03 = male in the app's ids; also accept words.
    if "MAI_03" in voice_id or "male" in voice_id.lower().replace("female", ""):
        gender = "male"
    else:
        gender = "female"
    # A real edge-tts voice name passed through unchanged.
    if voice_id.endswith("Neural"):
        return voice_id
    return VOICES[(lang, gender)]


async def synth(text: str, voice: str, rate: str, output: str, timeout: float) -> None:
    import edge_tts

    # edge-tts/aiohttp ignores proxy env vars: on a proxied host the
    # direct TLS handshake to speech.platform.bing.com fails with
    # WRONG_VERSION_NUMBER. Pass https_proxy through when present
    # (unset on Render, where direct egress works).
    proxy = (
        os.environ.get("https_proxy")
        or os.environ.get("HTTPS_PROXY")
        or os.environ.get("all_proxy")
        or os.environ.get("ALL_PROXY")
        or None
    )
    cafile = os.environ.get("SSL_CERT_FILE")
    if proxy and cafile and os.path.exists(cafile):
        # Proxied hosts MITM TLS with a private CA named by
        # SSL_CERT_FILE; edge-tts hardcodes a certifi-only SSL context
        # (edge_tts.network.SSL_CTX) and verification fails. Swap in a
        # context trusting the env CA bundle when one is provided.
        import ssl

        import edge_tts.communicate
        import edge_tts.network

        ctx = ssl.create_default_context(cafile=cafile)
        edge_tts.network.SSL_CTX = ctx
        edge_tts.communicate.SSL_CTX = ctx
    communicate = edge_tts.Communicate(text, voice, rate=rate, proxy=proxy)
    await asyncio.wait_for(communicate.save(output), timeout=timeout)


def main() -> int:
    parser = argparse.ArgumentParser(prog="tts")
    sub = parser.add_subparsers(dest="cmd")
    speak = sub.add_parser("speak")
    speak.add_argument("--output", required=True)
    speak.add_argument("--voice", default="")
    speak.add_argument("--language", default="en")
    speak.add_argument("--speed", type=float, default=100)
    speak.add_argument("--timeout-secs", type=float, default=25)
    speak.add_argument("--text", required=True)
    args = parser.parse_args()
    if args.cmd != "speak":
        parser.print_usage(sys.stderr)
        return 2

    text = args.text.strip()
    if not text:
        print("tts: empty text", file=sys.stderr)
        return 1
    voice = pick_voice(args.voice, args.language)
    # speed is a percent (100 = normal); edge-tts rate is a signed %.
    pct = int(round(args.speed)) - 100
    pct = max(-50, min(100, pct))
    rate = f"{pct:+d}%"
    last_err: Exception | None = None
    for _attempt in range(2):  # one retry for transient network errors
        try:
            asyncio.run(
                synth(text, voice, rate, args.output, max(5.0, args.timeout_secs))
            )
            return 0
        except Exception as e:  # noqa: BLE001 - report and exit nonzero
            last_err = e
    print(f"tts: edge-tts failed ({voice}): {last_err}", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
