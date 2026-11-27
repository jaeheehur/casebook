# 깊이노트 (Deepnote)

2주에 한 편 기업 분쟁 분석 글쓰기 루틴을 매일 체크하고 기록하는 개인용 웹앱입니다.

- **앱 코드:** 공개 저장소 `casebook` (GitHub Pages로 배포)
- **개인 데이터:** 비공개 저장소 `casebook-data`의 `deepnote.json` 한 파일 (GitHub Contents API로 읽기·쓰기)

## 개발 및 실행

```bash
npm install
npm test
npm run check
npm run build
```

## 배포 방법 (GitHub Pages)

1. `casebook` 공개 저장소에 코드를 푸시합니다.
2. GitHub 저장소 **Settings → Pages**에서 Source를 **GitHub Actions** (또는 `gh-pages` 브랜치)로 설정합니다.
3. `npm run build` 결과물(`dist/` 디렉터리)을 배포합니다. `vite.config.ts`에 `base: './'`가 설정되어 있어 `https://<owner>.github.io/casebook/` 경로에서 바로 동작합니다.

## Fine-grained 토큰 만드는 방법

토큰은 브라우저(`localStorage`)에만 저장되며 코드나 저장소에 남기지 않습니다.

1. GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens**로 이동합니다.
2. **Generate new token**을 누릅니다.
3. **Repository access**에서 **Only select repositories**를 선택하고 `casebook-data` 저장소 **하나만** 지정합니다.
4. **Permissions → Repository permissions**에서 **Contents**를 **Read and write**로 설정합니다.
5. 생성된 토큰을 복사해 앱 첫 화면의 입력창에 붙여넣습니다.

## 데이터 백업 및 터미널 조회

`casebook-data` 저장소에 매번 커밋으로 남으므로 git 히스토리 자체가 백업입니다.

터미널에서 현재 데이터를 읽으려면 아래 명령을 실행합니다:

```bash
gh api repos/<owner>/casebook-data/contents/deepnote.json --jq .content | base64 -d
```

로컬 파일로 백업하려면 위 출력 결과를 리다이렉트하면 됩니다:

```bash
gh api repos/<owner>/casebook-data/contents/deepnote.json --jq .content | base64 -d > deepnote-backup.json
```
