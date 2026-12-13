# Mallow Maze

1인칭 저폴리 추격 미로. 1층부터 산호 젤리가 쫓아오고, 층이 오를수록 미로는 커지고 추격자는 빨라집니다.

**바로 플레이:** [https://gcode77.github.io/mallow-maze/](https://gcode77.github.io/mallow-maze/)

## 조작

- WASD 이동, Shift 달리기 (달리거나 대시하면 소리가 나서 추격자가 더 빨리 따라옵니다)
- 마우스 시점, 클릭으로 고정
- F 또는 왼쪽 클릭: 민트 구슬로 젤리를 기절
- Q 또는 오른쪽 클릭: 크림 방패, 짧은 무적
- E: 산호 대시
- 휴대폰은 왼쪽 스틱으로 이동, 오른쪽 스틱으로 시점, 공격 / 무적 / 대시 버튼
- 민트 포탈에 들어가면 다음 층. 점수는 이 브라우저에 저장됩니다

복도의 아이템: 민트는 공격, 크림은 무적, 산호는 대시, 보석은 점수입니다. 시작할 때 각 능력을 한 번씩 가지고 있습니다.

## 실행

```bash
npm install
npm run dev
```

개발 서버는 `http://localhost:5173/mallow-maze/` 입니다.

```bash
npm run build
```

`dist/` 가 GitHub Pages(`gh-pages` 브랜치)에 올라갑니다.
