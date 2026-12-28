# 집사가 될 고양! — 3D 보드게임 시뮬레이터

카드 108장과 룰북(A5 12쪽)을 옮긴 2~5인 웹 보드게임입니다. AI 대전, 한 화면에서 같이 하기, 온라인 방을 지원합니다.

## 올리는 방법

빌드 과정이 없습니다. 파일을 올리면 그대로 동작합니다.

### 1. GitHub
1. 새 저장소를 만듭니다. (예: `jipsa-goyang`)
2. 압축을 푼 폴더 **안의 내용 전체**를 저장소에 올립니다. `wrangler.jsonc` 가 저장소 첫 화면에 보이면 맞습니다.

### 2. Cloudflare
1. Workers & Pages → 만들기 → **Workers** 에서 GitHub 저장소를 연결합니다. (Pages 가 아니라 Workers 여야 온라인 방 서버가 함께 올라갑니다.)
2. 프로젝트 이름은 `jipsa-goyang` (`wrangler.jsonc` 의 `name` 과 같아야 합니다), 빌드 명령은 비움, 배포 명령은 `npx wrangler deploy`.
3. 배포가 끝나면 `https://jipsa-goyang.<내 계정>.workers.dev` 에서 게임과 온라인 서버가 함께 열립니다. 따로 넣을 서버 주소는 없습니다.

저장소에 새 파일을 올리면 자동으로 다시 배포됩니다.

### GitHub Pages 에서도 열고 싶다면
Settings → Pages → `main` / `(root)`. 온라인 방은 `public/js/net/config.js` 의 Cloudflare 주소로 연결됩니다. 주소가 다르면 그 한 줄만 바꾸세요.

### 내 컴퓨터에서 확인
```
npm install
npm run dev      # http://localhost:8787  (온라인 방 포함)
npm test         # 규칙 검사
```
`index.html` 을 더블클릭해서 여는 방식은 브라우저 보안 때문에 동작하지 않습니다.

## 간택 규칙
간택 때는 사료와 화장실만 꼭 있으면 나머지 물품은 한 장까지 모자라도 입양할 수 있습니다. 가진 필요 물품은 모두 냅니다. `public/js/game/data.js` 의 `RULES` 에서 바꿀 수 있습니다.

## 카드 구성
물품 59장(사료·화장실 각 12, 나머지 7종 각 5), 고양이 20장, 1점/3점 10장, 5점/7점 19장. 모두 108장. 물품 그림은 33종이며, 그림이 달라도 이름이 같으면 같은 물품입니다.
처음 인쇄용 파일(14·4·12)에서 밸런스를 조정한 구성이며 `public/js/game/data.js` 에서 바꿀 수 있습니다. 구성을 바꾸면 `DECK_V` 도 올려 주세요.

## 구조

| 폴더 | 역할 | 아는 것 |
|---|---|---|
| `public/js/game/` | 규칙 엔진, 카드 데이터, AI | 규칙만. 화면·통신을 모름 |
| `public/js/render/` | Three.js 장면, 카드·테이블·카메라·연출 | 규칙이 알려 준 사건을 움직임으로 옮김 |
| `public/js/physics/` | Rapier 물리 세계 | 위치와 회전 값만 |
| `public/js/ui/` | 안내, 메뉴, 룰북, 기록, 소리 | |
| `public/js/net/` | 온라인 연결 | 메시지만 주고받음 |
| `public/js/app/` | 위 모듈을 이어 주는 진행자와 입력 | |
| `server/worker.js` | Cloudflare Worker + Durable Object | 브라우저와 **같은** 규칙 엔진으로 판정 |

- 규칙 숫자 바꾸기: `public/js/game/data.js` (`SETUP`, `MERGE_BONUS`, `RULES`)
- 카드 그림 바꾸기: `python3 tools/cards_atlas.py <카드 108장 A4 양면 PDF> public/assets`
- 룰북 바꾸기: `public/assets/rulebook/01.webp` ~ `12.webp`
- 고양이 피규어 바꾸기: `public/assets/models/cats.glb` (노드 이름 `cheese`, `white`, `mackerel`, `calico`, `tuxedo`)

## 소리
- 배경음악 `public/assets/audio/bgm1~3.mp3`: 이 게임용으로 새로 작곡. 악보와 연주 과정은 `tools/music.py` (악기 음원 FluidR3 GM, MIT)
- 효과음 `sfx.wav`: 카드·주사위·책 소리는 Kenney (kenney.nl, CC0), 고양이 울음은 OpenGameArt (CC0) 녹음. 묶는 과정은 `tools/sfx.py`
- 곡을 바꾸려면 같은 이름의 mp3 로 덮어쓰면 됩니다.

## 쓴 것
Three.js (MIT), Rapier (Apache-2.0), Pretendard (OFL, `public/assets/fonts/OFL.txt`).
나무·펠트·종이 질감, 고양이 피규어는 이 프로젝트용으로 직접 만들었습니다.
