// batch_analysis.js
import fs from "node:fs/promises";
import path from "node:path";
import {
  ComprehendClient,
  BatchDetectSentimentCommand,
  BatchDetectKeyPhrasesCommand,
} from "@aws-sdk/client-comprehend";

const region = process.env.AWS_REGION || "ap-northeast-2";
const inputFile = process.argv[2] || "customer_reviews.txt";
const outputCsv = process.argv[3] || "analysis_results.csv";
const lang = process.env.LANG_CODE || "ko"; // 기본 한국어

const client = new ComprehendClient({ region });
const chunk = (arr, n=25) => arr.reduce((a,_,i)=> (i%n? a[a.length-1].push(arr[i]) : a.push([arr[i]]), a), []);

const csvEscape = (s="") => `"${String(s).replace(/"/g,'""')}"`; // RFC4180 스타일

async function main() {
  const text = await fs.readFile(inputFile, "utf8");
  const lines = text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  if (!lines.length) {
    console.log("분석할 문장이 없습니다.");
    return;
  }

  let rows = [`Review,Sentiment,Positive_Score,Negative_Score,Key_Phrases`];

  const batches = chunk(lines, 25);
  let offset = 0;
  for (const batch of batches) {
    const [sent, kp] = await Promise.all([
      client.send(new BatchDetectSentimentCommand({ LanguageCode: lang, TextList: batch })),
      client.send(new BatchDetectKeyPhrasesCommand({ LanguageCode: lang, TextList: batch })),
    ]);

    // 인덱스 정렬
    const sentMap = new Map(sent.ResultList.map(r => [r.Index, r]));
    const kpMap   = new Map(kp.ResultList.map(r => [r.Index, r]));
    const errIdxs = new Set([
      ...(sent.ErrorList||[]).map(e=>e.Index),
      ...(kp.ErrorList||[]).map(e=>e.Index),
    ]);

    batch.forEach((originalText, i) => {
      const globalIdx = offset + i;
      if (errIdxs.has(i)) {
        rows.push(`${csvEscape(originalText)},${csvEscape("ERROR")},,,`);
        return;
      }
      const s = sentMap.get(i);
      const k = kpMap.get(i);
      const pos = s?.SentimentScore?.Positive ?? "";
      const neg = s?.SentimentScore?.Negative ?? "";
      const phrases = (k?.KeyPhrases||[])
        .sort((a,b)=>b.Score-a.Score)
        .map(p=>p.Text)
        .join("; ");
      rows.push([
        csvEscape(originalText),
        csvEscape(s?.Sentiment ?? ""),
        csvEscape(pos),
        csvEscape(neg),
        csvEscape(phrases),
      ].join(","));
    });

    offset += batch.length;
  }

  await fs.writeFile(outputCsv, rows.join("\n"), "utf8");
  console.log(`분석 완료! ${path.resolve(outputCsv)} 파일을 확인하세요.`);
}

main().catch(e => {
  console.error("실패:", e);
  process.exit(1);
});
