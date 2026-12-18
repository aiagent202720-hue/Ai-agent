import 'dotenv/config';
import express from 'express';
import OpenAI from 'openai';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '80kb' }));
app.use('/api/', rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.' } }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/api/health', (_req, res) => res.json({ ok: true, configured: Boolean(process.env.OPENAI_API_KEY) }));

app.post('/api/analyze', async (req, res) => {
  const passage = typeof req.body?.passage === 'string' ? req.body.passage.trim() : '';
  if (!passage) return res.status(400).json({ error: '영어 지문을 입력해 주세요.' });
  if (passage.length < 35) return res.status(400).json({ error: '분석할 지문이 너무 짧아요. 문장 두 개 이상을 입력해 주세요.' });
  if (passage.length > 12000) return res.status(413).json({ error: '지문이 너무 깁니다. 12,000자 이내로 입력해 주세요.' });
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.includes('여기에_')) {
    return res.status(503).json({ error: 'AI API 키가 아직 연결되지 않았어요. 서버 환경변수 OPENAI_API_KEY에 키를 등록해야 실제 AI 분석이 작동합니다.' });
  }

  const instructions = `당신은 한국 고2 상위권~고3 수능 영어 독해 전문 교사이자 정밀한 논리 분석 AI다. 입력은 영어 지문만 주어진다. 지문에 없는 사실을 만들어내지 말고, 근거와 추론을 구분한다. 출력은 반드시 유효한 JSON 객체 하나만 작성한다. 모든 설명은 자연스러운 한국어로, 영어 핵심 표현은 원문 그대로 병기한다. 학습자에게 실제로 도움이 되도록 구체적이고 깊게 분석한다.

다음 스키마를 반드시 따른다:
{
  "overview":{"topic":"글의 소재","thesis":"필자의 핵심 주장/요지","purpose":"글의 목적","one_line":"한 문장 요약","difficulty":"고2 상위권/고3/고3 심화 중 하나","confidence":"높음/보통/주의 필요"},
  "logic_map":[{"step":1,"role":"도입/문제제기/주장/근거/예시/대조/반박/결론 중 적절한 역할","summary":"이 부분의 의미","relation":"앞뒤 문장과의 논리 관계","evidence":"해당 지문의 짧은 원문 구절"}],
  "inference":{"implicit_meaning":"표면에 직접 쓰이지 않은 의미와 추론 과정","author_stance":"필자의 관점과 태도","assumptions":"논리가 성립하기 위해 깔린 전제","key_contrast":"핵심 대조 또는 전환"},
  "connectors":[{"expression":"연결 표현","function":"기능","effect":"논리 흐름에 미치는 효과","evidence":"원문 구절"}],
  "references":[{"expression":"지시어/대명사","referent":"가리키는 대상","reason":"판단 근거","evidence":"원문 구절"}],
  "sentences":[{"sentence":"핵심 문장 원문","translation":"자연스러운 해석","why":"핵심인 이유"}],
  "vocabulary":[{"word":"표현","meaning":"문맥상 의미","nuance":"이 문맥에서의 뉘앙스"}],
  "distractor_analysis":[{"trap":"오답 유형 이름","wrong_choice":"그럴듯하지만 틀린 가상 선지","why_wrong":"왜 틀리는지","evidence":"판단 근거가 되는 원문 구절","how_to_spot":"시험장에서 구별하는 법"}],
  "generated_question":{"type":"빈칸 추론/순서 배열/문장 삽입/주제·제목 중 가장 적절한 유형","question":"문제 발문","passage_or_blank":"필요한 지문 또는 빈칸 문맥","choices":["① ...","② ...","③ ...","④ ...","⑤ ..."],"answer":"정답 번호와 내용","explanation":"정답의 논리적 근거","choice_analysis":[{"choice":"선지","verdict":"정답/오답","reason":"근거를 들어 설명"}]},
  "transfer_tips":["이 지문에서 다음 독해에 적용할 전략 1","전략 2","전략 3"],
  "study_question":"이 지문을 제대로 이해했는지 확인하는 짧은 서술형 질문"
}

분석 지침:
- 문장별 논리 역할과 문장 간 관계를 구체적으로 추적한다. 단순히 접속사를 나열하지 않는다.
- 의미 추론은 원문 근거 → 중간 추론 → 결론 순서로 설명한다. 과도한 추측은 confidence에 표시한다.
- 지시어의 선행사는 문맥상 가장 타당한 것을 선택하고 이유를 제시한다. 불확실하면 후보와 불확실성을 밝힌다.
- 오답 분석은 실제 선택지가 제공되지 않았음을 전제로, 이 지문에서 출제될 법한 대표 오답 함정을 가상 선지로 만들어 분석한다. 실제 기출 선지인 것처럼 말하지 않는다.
- 생성 문제는 지문 내용을 바탕으로 정답이 하나로 명확하게 결정되도록 만든다. 선택지 다섯 개, 정답, 모든 선택지의 근거 있는 해설을 포함한다.
- 지문이 특정 문제 유형에 적합하지 않으면 가장 적합한 유형을 선택한다.
- 모든 배열은 최소 2개 이상, 최대 8개 정도로 알차게 구성한다. 핵심 정보가 없으면 빈 배열 또는 '해당 없음'을 쓴다.`;

  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-6-luna',
      instructions,
      // JSON mode requires the word "json" in the actual input message, not only in instructions.
      input: `다음 영어 지문을 분석하고 결과를 반드시 json 형식의 JSON 객체로 작성해 주세요. 지문 밖의 배경지식으로 내용을 단정하지 마세요.\n\n${passage}`,
      text: { format: { type: 'json_object' } },
      max_output_tokens: 6500
    });

    const raw = response.output_text;
    if (!raw) throw new Error('AI가 분석 결과를 반환하지 않았습니다.');
    let analysis;
    try { analysis = JSON.parse(raw); }
    catch { throw new Error('AI 응답을 분석 결과로 변환하지 못했습니다. 다시 시도해 주세요.'); }
    res.json({ analysis, model: process.env.OPENAI_MODEL || 'gpt-6-luna' });
  } catch (error) {
    console.error('Analysis error:', error?.message || error);
    const status = error?.status === 401 ? 502 : (error?.status >= 400 && error?.status < 500 ? 502 : 500);
    res.status(status).json({ error: error?.status === 401 ? 'API 키가 유효하지 않습니다. 서버 환경변수의 키를 확인해 주세요.' : (error?.message || 'AI 분석 중 오류가 발생했습니다.') });
  }
});


app.post('/api/similar', async (req, res) => {
  const passage = typeof req.body?.passage === 'string' ? req.body.passage.trim() : '';
  if (!passage) return res.status(400).json({ error: '먼저 원본 영어 지문을 입력해 주세요.' });
  if (passage.length < 35) return res.status(400).json({ error: '원본 지문이 너무 짧아요.' });
  if (passage.length > 12000) return res.status(413).json({ error: '지문이 너무 깁니다. 12,000자 이내로 입력해 주세요.' });
  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.includes('여기에_')) return res.status(503).json({ error: '서버 환경변수 OPENAI_API_KEY를 확인해 주세요.' });
  const instructions = `당신은 한국 수능 영어 고난도 독해 문항을 설계하는 전문 출제자다.
사용자가 준 원본 지문을 분석한 뒤, 원본과 주제·핵심 개념·논리 전개 방식·난이도가 유사하지만 문장과 사례는 독창적인 새 영어 지문을 만든다. 원문 문장을 복사하거나 단어만 바꾸지 않는다.
새 지문은 고2 상위권~고3 수준의 자연스러운 학술·비문학 영어로 약 220~320단어를 목표로 한다. 새 지문 자체만 읽어도 논리가 완결되어야 한다.
새 지문만을 근거로 수능형 5지선다 문제 5개를 만든다. 유형은 주제/요지, 빈칸 추론, 내용 추론, 어휘 의미, 문장 순서 또는 삽입 중 적절히 선택한다. 각 문항은 선택지 다섯 개, 정답 번호, 정답 해설, 모든 선지 해설을 제공한다. 오답은 매력적이지만 지문 근거와 어긋나게 설계한다.
모든 해설은 한국어로, 새 지문의 근거 구절을 인용한다. 출력은 반드시 유효한 JSON 객체 하나만 작성한다.
스키마: {"title":"한국어 제목","similarity_note":"원본과 공유하는 주제·논리 구조","passage":"새 영어 지문","passage_translation":"자연스러운 한국어 번역","questions":[{"type":"문제 유형","question":"발문","choices":["① ...","② ...","③ ...","④ ...","⑤ ..."],"answer":"정답 번호","explanation":"정답의 논리와 근거","choice_analysis":[{"choice":"선지","verdict":"정답 또는 오답","reason":"근거를 든 해설"}]}],"vocabulary":[{"word":"표현","meaning":"문맥상 의미","evidence":"지문 속 근거"}],"strategy":"독해 전략"}
문항은 정확히 5개, 각 선택지는 정확히 5개다. 원본을 베끼지 말고 독립된 새 글을 작성한다.`;
  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || 'gpt-6-luna',
      instructions,
      input: `원본과 유사한 새 지문을 독창적으로 작성하고, 그 새 지문만을 근거로 5문항의 수능형 문제 세트를 만들어 주세요. 결과는 반드시 json 객체로 출력하세요.\n\n[원본 지문]\n${passage}`,
      text: { format: { type: 'json_object' } },
      max_output_tokens: 7500
    });
    if (!response.output_text) throw new Error('AI가 유사 지문 결과를 반환하지 않았습니다.');
    let result;
    try { result = JSON.parse(response.output_text); } catch { throw new Error('AI 응답을 문제 세트로 변환하지 못했습니다. 다시 시도해 주세요.'); }
    if (!result.passage || !Array.isArray(result.questions) || result.questions.length < 1) throw new Error('AI 결과에 새 지문 또는 문제 목록이 없습니다.');
    res.json({ result });
  } catch (error) {
    console.error('Similar passage error:', error?.message || error);
    res.status(500).json({ error: error?.message || '유사 지문 생성 중 오류가 발생했습니다.' });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => console.log(`Context Analysis running on port ${port}`));
