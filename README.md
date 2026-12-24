# Atelier Piece · 지중해 아틀리에

[Excel 기술명세서](docs/TECHNICAL_SPEC.xlsx)에서 실행 구조, 게임 규칙, 8개 작품, 설정 및 API, 저장 방식과 빌드·검증 방법을 확인할 수 있습니다.

햇살 가득한 지중해 해안과 수채화·도자기 아틀리에를 테마로 한 크로스플랫폼 **직소 퍼즐 맞추기** 게임입니다.
macOS, Windows, 웹 브라우저 모두 **100% 동일한 HTML5 Canvas 엔진과 동일한 UI, 동일한 Web Audio 사운드스케이프**로 실행됩니다.

## 게임 특징

- **진짜 맞물리는 직소 퍼즐 조각**: 베지어 곡선 기반 프로시저럴 돌기/홈 생성으로 모든 조각이 실제 퍼즐처럼 자연스럽게 맞물립니다.
- **8개의 수제 프로시저럴 지중해 회화 작품**: 산토리니의 푸른 돔, 아말피 레몬 과수원, 베네치아 운하의 노을, 프로방스 라벤더 언덕, 포르투 아줄레주 광장, 지중해 등대와 항구, 올리브 테라스 카페, 토스카나 해바라기 들판
- **2가지 게임 모드**: 클래식(여유로운 조립 & 효율 보너스) / 시간 도전(카운트다운 & 2연속 콤보 시 +4초)
- **3단계 난이도**: 쉬움(4×3 · 12조각), 보통(5×4 · 20조각), 어려움(6×5 · 30조각)
- **편의 기능**: 부드러운 드래그 앤 드롭 & 클릭 배치 모두 지원, 마그네틱 스냅, 밑그림 보기 토글(`G`), 테두리 조각만 보기 필터(`E`), 스마트 힌트(`H`)
- **아틀리에 화랑 & 최고 기록**: 완성한 작품별 별점 수집 및 모드별 TOP 10 기록 자동 저장

## 배포판 실행 방법

| 플랫폼 | 배포 파일 | 실행 방법 |
| --- | --- | --- |
| **macOS** (Apple Silicon · Intel) | `dist/AtelierPiece-macOS.zip` | 압축 해제 후 `Atelier Piece.app` 실행 (WKWebView 네이티브 앱) |
| **Windows x64** | `dist/AtelierPiece-Windows-x64.zip` | 압축 해제 후 `Atelier Piece.exe` 실행 (Edge WebView2 네이티브 앱) |
| **Windows ARM64** | `dist/AtelierPiece-Windows-ARM64.zip` | 압축 해제 후 `Atelier Piece.exe` 실행 (Edge WebView2 네이티브 앱) |
| **웹 브라우저 (단일 파일)** | `dist/AtelierPiece.html` | Chrome, Safari, Edge, Firefox에서 바로 열기 |

## 개발 및 빌드

```sh
# 1. 단일 HTML 및 앱 아이콘 빌드
python3 build.py

# 2. macOS Universal (.app + .zip) 빌드 (macOS 전용)
bash macos/build.sh

# 3. Windows x64 / ARM64 (.exe + .zip) 크로스 빌드
python3 windows/build.py

# 4. 로컬 개발 서버 실행 (Go + Python 엔진)
python3 run.py  # 또는 go run .

# 5. 전체 자동화 테스트 (Python · Go · 오프라인 HTML)
python3 -m unittest discover -s tests -v
go test -v ./...
node tests/offline.cjs
```
