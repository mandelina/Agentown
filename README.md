# Agentown

여러 프로젝트에서 실행 중인 **Codex 세션을 한눈에 보는 로컬 3D 사무실**입니다. 기본 화면은 세션을 번호와 색으로 표시합니다. 질문이 생기면 궁금이방에서 기다리고, 작업을 마치면 답변을 들고 4층으로 모입니다.

어느 방에 있든 상단에서 전체 프로젝트의 **작업 중 · 승인 요청 · 질문 있어요 · 읽어주세요**를 확인할 수 있습니다. 항목을 선택하면 해당 세션 목록이 바로 열립니다.

> 앱 화면에는 Agentown으로 표시됩니다. 실행 파일과 설정 폴더는 기존 이름인 `BabyOffice`와 `BabyOfficeLocal`을 사용합니다.

## 설치 파일 만들기

macOS에서 Go, Python 3과 Apple 명령줄 도구를 사용합니다. 아래 명령은 설치 파일만 만들며 앱을 설치하거나 실행하지 않습니다.

```sh
python3 installer/build.py --personal
```

결과는 `build/installers/Personal/`에 저장됩니다. `--personal`을 생략하면 번호 마커가 있는 일반용 설치 파일을 `build/installers/Standard/`에 만듭니다. `--platform mac` 또는 `--platform windows`로 대상을 선택할 수 있습니다.

- Mac에서는 Universal PKG를 열어 응용 프로그램 폴더에 설치한 뒤 Agentown을 직접 엽니다. 같은 이름의 앱이 있으면 교체될 수 있습니다.
- Windows에서는 x64 또는 ARM64용 Setup.exe를 열어 설치를 확인한 뒤 시작 메뉴에서 Agentown을 엽니다. 현재 사용자 계정의 Programs 폴더에 설치하며 시작 메뉴 및 앱 제거 등록에 Windows PowerShell을 사용합니다. 제거하려면 앱을 종료하고 Windows 설정의 설치된 앱을 이용하세요.
- 개발자 배포 서명과 Apple 공증은 없습니다. 로컬 테스트용입니다. 기존 `release.py`와 `package_local.py`는 이전 버전의 ZIP 보관용입니다.

## 개발용 실행

[Go](https://go.dev/dl/) 1.27.5와 Git이 필요합니다. 웹 화면과 Three.js는 Go 실행 파일에 포함되며, 앱 실행에는 Node.js나 별도 웹 서버가 필요하지 않습니다.

```sh
git clone https://github.com/mandelina/Agentown.git
cd Agentown
go run .
```

Windows에서는 Edge 앱 창이나 기본 브라우저가 열립니다. macOS에서는 기본 브라우저가 열리고 Linux에서는 터미널에 표시된 로컬 주소를 직접 엽니다. 창을 모두 닫고 요청이 없으면 약 4~5분 후 서버가 종료됩니다. 터미널에서 실행했다면 Ctrl+C로 바로 종료할 수 있습니다.

Windows에서 실행 파일만 만들려면 다음 명령을 사용하세요.

```powershell
go build -trimpath -o .\BabyOffice.exe .
.\BabyOffice.exe
```

### 개인용 캐릭터 버전

일반 빌드는 번호 마커를 사용합니다. 8종 캐릭터와 아기 모습, 도감, 리뷰실 청소 동작을 사용하려면 저장소 루트에서 개인용 빌드를 실행하세요.

```sh
go run -tags=personal .
```

개인용 빌드는 처음부터 캐릭터를 표시합니다. **협업 및 설정 → 표시 테마**에서 번호 마커로 전환하거나 12자 이상의 비밀번호를 직접 설정할 수 있습니다. 잠금을 설정한 경우에만 서버를 다시 시작할 때 번호 마커로 돌아갑니다. 이때는 비밀번호를 입력해 개인용 테마를 여세요.

개인용 3D 사무실에서 치이카와는 각자 책상과 휴식 장소를 오가고, 친구를 만나면 인사하거나 함께 춤을 춥니다. 빈방의 파자마파티즈도 각자 청소와 놀이, 휴식을 선택합니다. 사무실에서 캐릭터 몸을 클릭하면 그 친구만 멈춥니다. 자율 행동은 세션 상태나 편지를 변경하지 않습니다.

각 세션이 처음 등장할 때 같은 화면과 방에 적은 캐릭터 중 하나를 무작위로 선택합니다. 이후 앱을 다시 열거나 층을 옮기거나 4층에 새 편지가 도착해도 같은 캐릭터가 나타납니다. 세션 상세에서 직접 선택한 캐릭터가 우선합니다. 이전 버전에서 화면에만 있던 자동 배정은 첫 실행 때 한 번 달라질 수 있습니다.

배정 기록은 앱의 로컬 설정 폴더에 있는 `characters-v1.json`에 저장됩니다. 프로젝트와 세션의 조합을 해시한 키와 캐릭터 번호만 기록합니다. 최근 7일 목록에서 사라져도 다시 나타날 때를 위해 배정은 유지합니다.

실행 파일을 만들려면 macOS에서는 `go build -tags=personal -trimpath -o Agentown .`, Windows에서는 `go build -tags=personal -trimpath -o Agentown.exe .`를 사용하세요.

캐릭터 소스는 저장소의 [personal.js](personal.js)에 있습니다. 표시 잠금은 앱 화면에만 적용됩니다. 소스와 개인용 실행 파일에 포함된 캐릭터는 암호화되지 않습니다.

### 내 세션이 안 보일 때

- Codex를 사용한 OS 계정으로 실행하세요. 기본 탐색 위치는 Windows의 `%USERPROFILE%\.codex\sessions`와 macOS·Linux의 `~/.codex/sessions`입니다. `CODEX_HOME`을 설정했다면 그 아래의 `sessions`를 읽습니다.
- 최근 7일 내 수정된 세션 파일 중 최대 100개를 읽습니다. 파일이 더 많으면 최근 활동 시각을 기준으로 추립니다. 같은 ID가 여러 번 발견되면 잘못된 대화가 열리지 않도록 제외합니다.
- 작업 상태는 기록된 이벤트로 추정합니다. 작업 중인 세션에 10분 넘게 새 기록이 없으면 상태 미상으로 바뀝니다. 완료 표시는 결과의 정확성을 보증하지 않습니다.

## 사무실 둘러보기

| 층 | 용도 |
| --- | --- |
| 1층 작업실 | 개발 중인 세션을 찾고 작업 위치로 바로 이동합니다. |
| 2층 테스트실 | 테스트와 검증 업무를 모아 봅니다. |
| 3층 리뷰실 | 코드 리뷰와 검토가 필요한 업무를 모아 봅니다. |
| 4층 읽어주세요 | 여러 프로젝트에서 도착한 새 답변을 한곳에서 확인합니다. |

- **지도 이동** · 상단 사무실과 Agentown 로고를 누르면 4층 건물 전체로 돌아갑니다. 휠로 확대하고 축소합니다. 층 → 사무실 → 방을 선택하면 프로젝트가 열립니다. 층과 사무실에 마우스를 올리면 프로젝트별 알림이 보입니다.
- **방 배치** · 한 사무실에 프로젝트 방이 여섯 개씩 있습니다. 새 프로젝트는 빈자리에 들어갑니다. 최근 세션이 사라진 방은 휴면 상태가 되고, 수동으로 철거해도 프로젝트 파일과 대화는 유지됩니다.
- **업무 분류** · 제목과 업무명으로 층을 추천합니다. 세션 설정에서 직접 층을 지정할 수 있습니다.
- **표시 테마** · 기본 빌드에는 번호 마커만 포함됩니다. 개인용 빌드에서만 `협업 및 설정 → 표시 테마`를 열어 직접 비밀번호를 설정하고 개인용 도감을 볼 수 있습니다. 비밀번호를 설정한 뒤에는 기본 테마로 전환하거나 서버를 재시작하면 잠깁니다.
- **편지 라운지** · 프로젝트 화면이나 알림판에서 `4층 읽어주세요 바로가기`를 누르면 라운지가 열립니다. 마커나 이름표에 마우스를 올리면 오른쪽에서 해당 세션의 편지가 강조됩니다. `다음에도 4층에서 시작`을 체크하면 다음 실행 때 라운지가 열립니다.

## 질문과 답변 확인하기

1. 상단 상태를 눌러 질문, 승인 요청 또는 새 편지를 고릅니다. 실제 답변과 승인은 해당 세션이 실행 중인 앱에서 진행하세요.
2. 마커나 캐릭터를 누르면 그 자리에서 멈추고 오른쪽에 해당 작업이나 편지가 강조됩니다. 한 번 더 누르거나 빈 공간을 누르면 다시 움직입니다. 편지에는 답변이 두 줄까지 보이며 마우스를 올려 더 읽어도 읽음으로 처리되지 않습니다. Windows와 macOS에서는 `codex://threads/` 링크를 처리하는 앱이 등록되어 있으면 이름표나 답변을 눌러 해당 세션을 열 수 있습니다. Linux에서는 직접 열기를 지원하지 않습니다.
3. `읽었어요`로 한 건씩 처리하거나 범위를 확인하고 여러 건을 함께 읽음 처리할 수 있습니다. 읽은 편지의 마커는 라운지에서 나갑니다.

**읽음 동기화**는 지원되는 Windows 환경에서 Codex의 로컬 읽음 상태와 `codex.exe`의 앱 서버를 사용합니다. 표시한 답변 이후 새 답변이 오면 이전 확인으로 새 편지까지 읽히지 않도록 변경 여부를 검사합니다.

Windows에서 Codex 데이터베이스를 조회했을 때 Codex·Orca 데스크톱에서 시작한 세션에 알림 기록이 없으면 새 편지에서 제외합니다. 알림 기록이 없는 일반 CLI 세션은 앱 자체 읽음 기록을 사용합니다. 자세한 조건은 [보안 및 데이터 처리](SECURITY.md)를 확인하세요.

## 선택 기능

- **Orca** · 상단 연결 메뉴에서 `읽기 전용 연결`을 켜면 설치된 Orca CLI로 로컬 에이전트와 작업 폴더를 약 15초마다 조회합니다. Codex 기록과 경로가 겹치는 에이전트는 중복 가능성을 표시합니다. Orca에 작업을 보내거나 로그인 계정을 바꾸지 않습니다.
- **로컬 메시지함** · 같은 프로젝트의 두 세션 사이에 메모를 남깁니다. 메시지는 앱 전용이며 Codex 대화에 입력되지 않습니다. 자동 협업은 기본으로 꺼져 있습니다. 켜면 한 방향으로 30분 동안 최대 3건의 인계에 대해 접수와 편집 경로 비교 결과를 회신합니다.
- **터미널** · `go run . list`로 로컬 목록을 확인합니다. `read`와 `send`는 발신 세션의 `CODEX_THREAD_ID`가 필요합니다. 명령 인자와 출력에 비밀값을 넣지 마세요.

## 개발과 테스트

```sh
go test -count=1 ./...
go test -tags=personal -count=1 ./...
go vet ./...
node qa/roam.cjs
node qa/pajamas.cjs
```

브라우저 테스트는 Node.js 24, Playwright, Chrome을 사용합니다. 아래는 Windows PowerShell 예시입니다. Chrome을 다른 폴더에 설치했다면 `CHROMIUM`을 실제 실행 파일 경로로 바꾸세요.

```powershell
npm install --no-save --package-lock=false playwright@1.66.0
$env:CHROMIUM = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node qa/build-host.cjs
node qa/models.cjs ./build/qa.exe
node qa/models.cjs ./build/qa.exe ./personal.js
node qa/privacy.cjs ./build/qa.exe
node qa/lounge.cjs ./build/qa.exe
node qa/orca.cjs ./build/qa.exe ./build/orca-fixture.exe
go build -tags=personal -overlay=build/overlay.json -o build/personal-qa.exe .
node qa/sleep.cjs ./build/personal-qa.exe --personal
node qa/residents.cjs ./build/personal-qa.exe 4
node qa/residents.cjs ./build/personal-qa.exe 6
node qa/floor-colors.cjs ./build/personal-qa.exe
node qa/restart-colors.cjs ./build/personal-qa.exe
```

테스트용 서버는 데스크톱 창을 열지 않고 로컬 주소를 출력합니다. 테스트는 임시 세션을 만들며 캡처와 빌드 결과는 `build/`에 저장됩니다. Windows의 `qa/read-sync.cjs`는 설치된 Codex CLI와 임시 데이터베이스를 사용하는 별도 통합 테스트입니다.

| 경로 | 역할 |
| --- | --- |
| `main.go`, `directory.go`, `conversation.go` | 세션 탐색, 프로젝트 목록, 알림과 대화 |
| `codex_read.go`, `receipts_*.go`, `orca*.go` | Codex 읽음 상태와 Orca 연결 |
| `web/atlas.js`, `web/board.js` | 층과 방 이동, 전체 알림판 |
| `web/world.js`, `web/lounge.js`, `web/roam.js` | 3D 장면, 편지 라운지, 캐릭터 행동 |
| `theme*.go`, `web/markers.js`, `personal.js` | 빌드별 테마 선택, 기본 마커와 개인용 캐릭터 |
| `qa/`, `*_test.go` | 브라우저 테스트와 Go 테스트 |

## 화면 공유와 저장소 관리

화면에 프로젝트 이름, 질문과 답변 일부가 표시됩니다. 화면을 공유하거나 이슈를 올리기 전에 캡처와 로그를 확인하세요. 세션 원본, 로컬 설정, 임시 접속 주소, 토큰은 커밋하지 마세요.

포함된 외부 구성 요소의 라이선스는 [Three.js](THREE-LICENSE)와 [Lucide](web/LICENSE)에서 확인할 수 있습니다.
