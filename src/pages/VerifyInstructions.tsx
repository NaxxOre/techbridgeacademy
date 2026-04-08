// src/pages/VerifyInstructions.tsx
import { ExternalLink } from "lucide-react";

const BOT_USERNAME = "techbridgeacademyBot";

export default function VerifyInstructions() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold mb-6">Verify your account via Telegram</h1>

      <ol className="space-y-6 text-lg">
        <li>
          <strong>Step 1:</strong> In the sign-in window click <em>Get Code</em>. A code appears.
          <img className="rounded-lg mt-3 border" src="/verify/step1.png" alt="Get Code" />
        </li>
        <li>
          <strong>Step 2:</strong> Click <em>Copy</em>.
          <img className="rounded-lg mt-3 border" src="/verify/step2.png" alt="Copy code" />
        </li>
        <li>
          <strong>Step 3:</strong> Open our bot{" "}
          <a className="underline inline-flex items-center gap-1" href={`https://t.me/${BOT_USERNAME}`} target="_blank" rel="noreferrer">
            @{BOT_USERNAME} <ExternalLink className="w-4 h-4" />
          </a>. If it’s your first time, tap <em>Start</em>.
          <img className="rounded-lg mt-3 border" src="/verify/step3.png" alt="Open bot" />
        </li>
        <li>
          <strong>Step 4:</strong> Paste the code as a plain message and send.
          <img className="rounded-lg mt-3 border" src="/verify/step4.png" alt="Paste code" />
        </li>
        <li>
          <strong>Step 5:</strong> You’ll see <em>Verified</em> in the website dialog. Finish sign-up or sign-in.
          <img className="rounded-lg mt-3 border" src="/verify/step5.png" alt="Verified" />
        </li>
      </ol>

      <p className="mt-8 text-sm text-muted-foreground">
        Having trouble opening Telegram links? Try this mobile deep link:{" "}
        <a className="underline" href={`tg://resolve?domain=${BOT_USERNAME}`}>tg://resolve?domain={BOT_USERNAME}</a>
      </p>
    </div>
  );
}
