# 마왕, 절대 지켜!

단일 HTML 던전 디펜스 게임 (피클 스토어 출시작). 답변은 한국어로.

## 절대 깨지면 안 되는 것
- 게임 본체에 외부 URL·CDN·외부 폰트·base64 이미지 추가 금지 (오프라인 실행)
- 용량: 홍보 오버레이를 합친 최종 파일이 **100,000바이트**를 넘으면 스토어 업로드가 안 됨.
  오버레이가 1,213바이트이므로 빌드된 `index.html`의 한도는 **98,787바이트**.
  `node build.js`가 이 한도를 넘으면 실패하고, 병합 후 크기도 함께 출력함.
  오버레이 크기가 바뀌면 `build.js`의 `OVERLAY`와 이 줄을 함께 고칠 것
- 저장 키 `eco_dungeon_save_v3`의 필드(bestWave, bestScore, seen, mute, intro, tut, cleared)는
  이름과 뜻을 바꾸지 않기 (기존 유저 기록 유지). 새 필드 추가는 가능
- `TEST_UNLOCK_ALL`은 `src/index.html`에서 항상 false
- 홍보 오버레이(`#ps-ov`, `#ps1~#ps3`, 인라인 스크립트)는 저장소에 없고 출시 전에 따로 붙임.
  `p1~p3.jpg`는 같은 폴더에 따로 올리는 파일이라 용량 계산에서 빠짐.
  파일을 건넬 때 오버레이가 빠져 있다고 알릴 것

## 작업 방식
- 고치는 파일은 `src/index.html`. `index.html`은 `node build.js`가 만드는 결과물이라 직접 고치지 않기
- `node build.js --test`로 자동 플레이용 `test.html` 생성 (git에는 올리지 않음)
- 밸런스 수치나 규칙을 바꾸면 규칙 탭, 도감 설명, `README.md`도 함께 맞추기
- 밸런스는 `node tools/bot-smart.js [판수] [방침] [난이도]`로 확인. 100판 이상으로 잴 것
- 수정 전후 변경된 수치만 짧게 요약 보고
