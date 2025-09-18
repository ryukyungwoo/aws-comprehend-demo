// monitor_reviews.js
import readline from "node:readline";
import {
  ComprehendClient,
  DetectSentimentCommand,
} from "@aws-sdk/client-comprehend";

const region = process.env.AWS_REGION || "ap-northeast-2";
const lang   = process.env.LANG_CODE || "ko";
const threshold = Number(process.env.NEG_THRESHOLD || "0.7");

const client = new ComprehendClient({ region });

console.log("실시간 리뷰 모니터링을 시작합니다...");
console.log("부정적 리뷰가 감지되면 알림이 표시됩니다.");
console.log("종료하려면 'quit' 입력.\n");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });

function ask() {
  rl.question("새 리뷰를 입력하세요: ", async (review) => {
    const line = review.trim();
    if (!line) return ask();
    if (line.toLowerCase() === "quit") { rl.close(); return; }

    try {
      const res = await client.send(new DetectSentimentCommand({
        Text: line,
        LanguageCode: lang,
      }));
      const s = res.Sentiment;
      const neg = res.SentimentScore?.Negative ?? 0;

      if (s === "NEGATIVE" && neg > threshold) {
        console.log(`🚨 부정적 리뷰 감지! 즉시 대응이 필요합니다. (부정 점수: ${neg.toFixed(4)})`);
      } else {
        console.log(`✅ 리뷰 감정: ${s} (Negative=${neg.toFixed(4)})`);
      }
    } catch (e) {
      console.error("오류:", e?.message || e);
    }
    console.log("---");
    ask();
  });
}

ask();

rl.on("close", () => {
  console.log("모니터링을 종료합니다.");
  process.exit(0);
});
