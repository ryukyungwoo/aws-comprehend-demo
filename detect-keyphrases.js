// detect-keyphrases.js
import fs from "node:fs/promises";
import { ComprehendClient, BatchDetectKeyPhrasesCommand } from "@aws-sdk/client-comprehend";

const file = process.argv[2] || "keyphrase_reviews.txt";  // 기본 파일명
const region = process.env.AWS_REGION || "ap-northeast-2"; // 필요시 변경

const text = await fs.readFile(file, "utf8");
const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
if (!lines.length) { console.log("파일에 내용이 없습니다."); process.exit(0); }
if (lines.length > 25) console.log(`주의: 25개까지만 분석 (총 ${lines.length}개 중 앞 25개만)`);

const client = new ComprehendClient({ region });
const res = await client.send(new BatchDetectKeyPhrasesCommand({
  LanguageCode: "ko",
  TextList: lines.slice(0, 25),
}));

const table = res.ResultList
  .sort((a,b) => a.Index - b.Index)
  .map(r => {
    const phrases = (r.KeyPhrases ?? [])
      .sort((x,y) => y.Score - x.Score)
      .map(k => `${k.Text}(${k.Score.toFixed(4)})`)
      .join(", ");
    return { "#": r.Index, Text: lines[r.Index], KeyPhrases: phrases || "-" };
  });

console.table(table);
if (res.ErrorList?.length) console.log("\n에러:", res.ErrorList);
