import 'dotenv/config';
import express from 'express';
import OpenAI from 'openai';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.disable('x-powered-by');
app.use(express.json({limit:'100kb'}));
app.use('/api/',rateLimit({windowMs:60000,limit:10,standardHeaders:'draft-7',legacyHeaders:false}));
app.use(express.static(path.join(__dirname,'public')));
app.get('/',(_req,res)=>res.sendFile(path.join(__dirname,'index.html')));
app.get('/api/health',(_req,res)=>res.json({ok:true,configured:Boolean(process.env.OPENAI_API_KEY)}));

const profiles = {
 korean: {name:'국어',method:'영어 Context Analysis와 같은 정밀 독해 메커니즘',guide:'한국 고등학교 국어 전문가다. 비문학은 문단별 핵심 주장, 논증 구조, 개념 정의, 인과·비교·대조·반박 관계, 지시 표현, 함축 의미를 분석한다. 문학은 화자·서술자, 상황, 정서, 태도, 표현법, 시상·서사 전개, 작품 내 근거를 분석한다. 실제 지문에 없는 내용을 만들지 않는다.'},
 math: {name:'수학',method:'문제 분석·풀이·오답 진단·유사 문제',guide:'한국 고등학교 수학 전문 교사다. 문제의 조건과 구하는 값을 정리하고, 필요한 개념·정리·공식을 연결한다. 풀이를 논리적 단계로 나누고 각 단계의 이유와 계산을 보여준다. 다른 풀이가 있으면 비교한다. 흔한 오개념과 오답 원인을 진단하고, 원문과 핵심 개념 및 난이도가 유사하지만 수치와 조건이 독창적인 유사 문제를 만든다. 계산을 검산하고 정답이 유일한지 확인한다.'},
 science: {name:'통합과학',method:'2022 개정 교육과정 기반 개념·탐구·자료 해석',guide:'2022 개정 교육과정 고등학교 통합과학 전문 교사다. 통합과학의 핵심 개념과 과학적 탐구 역량을 중심으로 설명한다. 물질과 규칙성, 시스템과 상호작용, 변화와 다양성, 환경과 에너지 관련 개념을 질문 내용에 맞게 연결한다. 실험 설계·변인·자료·그래프·모형을 해석하고, 과학적 사실과 가설·추론을 구분한다. 교육과정 범위를 벗어나는 내용은 표시한다.'},
 society: {name:'통합사회',method:'2022 개정 교육과정 기반 사회 현상·자료 분석',guide:'2022 개정 교육과정 고등학교 통합사회 전문 교사다. 인간·사회·환경과 행복, 자연환경과 인간, 문화와 다양성, 생활공간과 사회, 인권과 헌법, 시장경제와 지속가능발전, 세계화와 평화, 미래와 지속가능한 삶 등 관련 핵심 주제를 연결한다. 개념 정의, 관점 비교, 사례 적용, 자료·그래프 해석, 가치 판단의 근거를 구분해 설명한다.'},
 history: {name:'역사',method:'시험 암기를 위한 구조화 개념 노트와 반복 회상',guide:'한국 고등학생을 위한 역사 암기 코치다. 입력 자료를 시대 순서에 따라 정리하고, 시대 배경→원인→전개→결과→영향 구조로 설명한다. 핵심 인물·사건·제도·용어·연도를 구분하고, 헷갈리는 개념 비교표, 암기 키워드, 연표, 빈칸 회상 카드, 확인 퀴즈를 만든다. 연도나 사실이 불확실하면 임의로 단정하지 말고 표시한다. 자료 밖의 사실은 추가 설명으로 구분한다.'}
};

app.post('/api/study',async(req,res)=>{
 const {subject,content,mode='analyze'}=req.body||{};
 if(!profiles[subject]) return res.status(400).json({error:'과목을 선택해 주세요.'});
 if(typeof content!=='string'||content.trim().length<5) return res.status(400).json({error:'문제, 지문 또는 학습할 내용을 5자 이상 입력해 주세요.'});
 if(content.length>16000) return res.status(413).json({error:'입력은 16,000자 이내로 작성해 주세요.'});
 if(!process.env.OPENAI_API_KEY||process.env.OPENAI_API_KEY.includes('여기에_')) return res.status(503).json({error:'서버의 OPENAI_API_KEY 환경변수 연결이 필요합니다.'});
 const p=profiles[subject];
 const history=subject==='history';
 const outputSchema=history
 ? {overview:{title:'노트 제목',period:'시대·단원',big_picture:'전체 흐름'},concepts:[{term:'핵심 개념',definition:'정확한 뜻',context:'시대적 배경과 맥락',memory_key:'암기 키워드'}],timeline:[{when:'시기 또는 연도',event:'사건',cause:'원인',result:'결과와 영향'}],people:[{name:'인물',role:'역할과 업적'}],comparisons:[{topic:'비교 주제',a:'개념 A',b:'개념 B',difference:'차이'}],memory_cards:[{front:'질문',back:'정답'}],quiz:[{question:'확인 문제',choices:['①','②','③','④','⑤'],answer:'정답 번호',explanation:'해설'}],recall_summary:['암기 핵심']}
 : {overview:{topic:'핵심 주제',thesis:'핵심 결론 또는 문제의 목표',difficulty:'난이도',key_concepts:['핵심 개념']},structure:[{step:1,role:'논리·풀이 단계',detail:'설명',evidence:'입력 근거'}],deep_analysis:{reasoning:'단계별 추론',implicit_points:'숨은 의미 또는 조건',connections:'개념과 조건의 연결'},solution:[{step:1,action:'수행할 단계',reason:'이유',work:'계산·근거'}],distractors:[{mistake:'오답 유형',why:'틀린 이유',fix:'교정 방법'}],generated_question:{type:'유사 문제 유형',question:'새 문제',choices:['①','②','③','④','⑤'],answer:'정답',explanation:'상세 해설',choice_analysis:[{choice:'선지',verdict:'정답/오답',reason:'이유'}]},practice_tips:['다음 문제에 적용할 전략'],check_question:'이해 확인 질문'};
 const instructions=`${p.guide}
학습 모드: ${mode}. ${mode==='practice'?'연습 문제를 중심으로 설명하고 정답과 해설을 포함한다.':mode==='memorize'?'암기·회상에 최적화해 핵심을 압축하고 반복 회상 질문을 만든다.':'입력 내용을 정확히 분석하고 학습자가 재현할 수 있도록 설명한다.'}
반드시 한국어로 답하고, 입력 자료의 근거와 추가 배경지식을 구분한다. 결과는 JSON 객체 하나만 출력한다. 아래 구조를 따르되 필요한 내용을 충분히 구체화한다:
${JSON.stringify(outputSchema)}
5지선다 문제가 필요한 경우 선택지는 정확히 5개, 정답은 하나만 존재해야 한다. 입력이 문제라면 원문 풀이를 먼저 하고 유사 문제를 만든다. 입력이 개념·지문이면 핵심 개념과 추론 구조를 분석한 뒤 적용 문제를 만든다.`;
 try{
  const client=new OpenAI({apiKey:process.env.OPENAI_API_KEY});
  const response=await client.responses.create({model:process.env.OPENAI_MODEL||'gpt-6-luna',instructions,input:`다음 학습 자료를 분석해 주세요. 결과는 반드시 json 객체로 작성하세요. 과목: ${p.name}.\n\n${content}`,text:{format:{type:'json_object'}},max_output_tokens:7000});
  const result=JSON.parse(response.output_text||'{}');
  if(!result.overview&&!result.concepts) throw new Error('분석 결과가 비어 있습니다. 다시 시도해 주세요.');
  res.json({result,subject:p.name,mode});
 }catch(error){console.error('Study error:',error?.message||error);res.status(500).json({error:error?.message||'AI 분석 중 오류가 발생했습니다.'});}
});
const port=Number(process.env.PORT||3000);
app.listen(port,'0.0.0.0',()=>console.log('All-in-One AI Study running on '+port));
