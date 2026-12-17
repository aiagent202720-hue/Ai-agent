CONTEXT ANALYSIS — 실제 AI 웹앱
================================

이 버전은 브라우저 안에서 규칙만으로 흉내 내는 프로그램이 아닙니다.
Node.js 서버가 OpenAI Responses API를 호출해 실제 AI 분석을 수행합니다.

[포함 기능]
- 글의 주제, 요지, 목적, 한 문장 요약
- 문장별 논리 구조와 문장 간 관계
- 숨은 의미, 필자의 관점, 전제, 대조 추론
- 연결어·담화표지 및 지시어 추적
- 핵심 문장과 문맥상 어휘
- 실제 선지가 주어지지 않은 경우 지문에 기반한 '가상 오답 함정' 생성 및 분석
- 지문 기반 수능형 5지선다 문제 생성, 정답과 선지별 해설
- 다음 지문에 적용할 독해 전략

[중요: 실제 AI를 쓰기 위한 준비]
OpenAI API 키와 API 결제 설정이 필요합니다. ChatGPT 구독과 API 사용료는 별개입니다.
키를 웹페이지(index.html)에 절대 넣지 마세요. 서버 환경변수에만 저장합니다.

[가장 쉬운 실행 방법 - PC가 있을 때]
1. Node.js 20 이상 설치: https://nodejs.org/
2. 이 폴더를 PC에 압축 해제합니다.
3. 폴더에서 터미널/명령 프롬프트를 열고 npm install 실행
4. .env.example 파일을 복사해 파일명을 .env로 바꿉니다.
5. .env 안 OPENAI_API_KEY= 뒤에 발급받은 API 키를 붙여넣습니다.
6. npm start 실행
7. 브라우저에서 http://localhost:3000 접속

[갤럭시 탭에서 배포하기]
태블릿에서 ZIP 파일 자체만 열어서는 서버가 실행되지 않습니다.
온라인 배포 서비스(Render 등)에 이 프로젝트를 올려 서버를 실행해야 합니다.
1. GitHub 계정을 만들고 새 Private 저장소를 생성합니다.
2. ZIP 압축을 풀고 프로젝트 파일들을 저장소에 업로드합니다. .env 파일은 절대 업로드하지 않습니다.
3. Render(https://render.com)에 가입하고 New > Web Service를 선택한 뒤 GitHub 저장소를 연결합니다.
4. Runtime: Node, Build Command: npm install, Start Command: npm start 로 설정합니다.
5. Environment Variables에 OPENAI_API_KEY와 OPENAI_MODEL을 등록합니다.
   OPENAI_API_KEY = 발급받은 API 키
   OPENAI_MODEL = gpt-6-luna (계정에서 사용 가능한 모델인지 확인)
6. Deploy 후 Render가 제공한 웹 주소를 엽니다.

[API 키 발급]
https://platform.openai.com/api-keys
API 결제 및 사용 한도 설정은 https://platform.openai.com/settings/organization/billing/overview 에서 확인합니다.
API 가격은 모델에 따라 달라집니다: https://platform.openai.com/pricing

[보안 및 제한]
- API 키는 서버 환경변수에서만 읽습니다.
- API 요청은 IP별 분당 8회로 제한합니다.
- 지문 입력은 12,000자까지 허용합니다.
- 오답 분석은 선지가 없는 상태에서 생성한 가상 오답 함정입니다. 실제 문제의 선지를 넣어 검증하는 기능과는 구별됩니다.
- 모델의 해석은 틀릴 수 있으므로 원문 근거와 함께 검토해야 합니다.
- Render 등 호스팅 업체의 무료 플랜, 슬립 정책, 결제 조건은 변경될 수 있습니다.

[파일 구조]
server.js          AI API 호출 및 서버
public/index.html  반응형 웹사이트 화면
package.json       실행에 필요한 패키지
.env.example       API 키 설정 예시
.gitignore         비밀키 및 설치 폴더 업로드 방지
