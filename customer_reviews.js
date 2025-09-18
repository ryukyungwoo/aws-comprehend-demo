// sentiment-min.js
import fs from "node:fs/promises";
import { ComprehendClient, BatchDetectSentimentCommand } from "@aws-sdk/client-comprehend";

// 기존: const file = process.argv[2] || "customerreview";
const candidates = [process.argv[2], "customerreview", "customer_reviews.txt"].filter(Boolean);
let file;
for (const c of candidates) { try { await fs.access(c); file = c; break; } catch {} }
if (!file) { console.error("파일을 찾지 못했습니다. node sentiment.js <파일명>"); process.exit(1); }
const region = process.env.AWS_REGION || "ap-northeast-1";

const text = await fs.readFile(file, "utf8");
const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
if (!lines.length) { console.log("파일에 내용이 없습니다."); process.exit(0); }
if (lines.length > 25) console.log(`주의: 25개까지만 분석 (총 ${lines.length}개 중 앞 25개만)`);

const client = new ComprehendClient({ region });
const res = await client.send(new BatchDetectSentimentCommand({
  LanguageCode: "ko",
  TextList: lines.slice(0, 25),
}));

const table = res.ResultList
  .sort((a,b) => a.Index - b.Index)
  .map(r => ({
    "#": r.Index,
    Review: lines[r.Index],
    Sentiment: r.Sentiment,
    Positive: r.SentimentScore.Positive.toFixed(4),
    Negative: r.SentimentScore.Negative.toFixed(4),
    Neutral:  r.SentimentScore.Neutral.toFixed(4),
    Mixed:    r.SentimentScore.Mixed.toFixed(4),
  }));

console.table(table);
if (res.ErrorList?.length) console.log("\n에러:", res.ErrorList);
