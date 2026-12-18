# ALL-IN-ONE AI STUDY

별도 서비스로 배포하는 통합 학습 앱입니다. 기존 Context Analysis 서비스의 루트 파일과 설정을 변경하지 않습니다.

## 과목
- 국어: 영어 Context Analysis와 유사한 지문·논리·함축·선지 분석
- 수학: 조건 분석, 단계별 풀이, 오답 진단, 유사 문제
- 통합과학: 2022 개정 교육과정 기반 개념·탐구·자료 해석
- 통합사회: 2022 개정 교육과정 기반 개념·사례·자료 해석
- 역사: 시대별 개념 노트, 연표, 인물·사건, 암기 카드, 회상 퀴즈

## 배포
Render에서 이 저장소를 이용해 새 Web Service를 만들고 Root Directory를 `all-in-one`으로 지정합니다. Build Command는 `npm install`, Start Command는 `npm start`입니다. 기존 영어 앱과 별도 서비스로 배포합니다.
환경변수 `OPENAI_API_KEY`를 설정하고, `OPENAI_MODEL`은 현재 계정에서 사용할 수 있는 모델로 설정합니다.
