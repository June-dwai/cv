# 개인 홈페이지 운영 소스

[운영 중인 Git 소스 열기](https://junhokang.com/version). 홈페이지를 제공하는 배포가 자신의 커밋으로 연결합니다. 이전 버전의 커밋과 상태는 [GitHub Production 배포 기록](https://api.github.com/repos/June-dwai/cv/deployments?environment=Production)에서 확인할 수 있습니다.

1. `release`에서 작업 브랜치를 만들고 수정본을 GitHub에 올립니다.
2. 커밋의 Vercel 미리보기에서 변경한 화면과 한국어·영어 페이지를 확인합니다.
3. 검증한 변경을 `release`에 반영하면 Vercel이 lint와 프로덕션 빌드를 실행합니다. 성공한 배포에 운영 도메인을 연결합니다.

배포 후 `/ko`, `/en`, `/ko/news`, CV PDF가 열리는지 확인합니다. `/admin/news`에 로그인 없이 접근하면 `/admin/login`으로 이동해야 합니다. 이전 버전 복구는 `release`에서 문제 커밋을 되돌려 같은 절차로 배포합니다.

미리보기는 Vercel 인증 뒤에서 공개 페이지의 디자인을 확인하는 용도입니다. Neon과 Blob 연결에서 Preview 환경을 제외하며, 관리 화면과 쓰기 API는 `403`을 반환합니다. 미리보기 소식 목록은 DB 없이 비어 있습니다. 프로젝트의 Preview에 데이터베이스·Blob·관리자 자격이 설정되면 빌드가 중단됩니다.

## 관리자 패스키

관리자는 `https://junhokang.com/admin/login`에서 기기의 패스키로 로그인합니다. 브라우저가 기기 잠금 해제나 생체 인증을 요청합니다. 로그인은 1시간 동안 유효하며 로그아웃하면 서버의 세션도 해지됩니다.

처음 등록하거나 두 번째 기기를 추가할 때에는 소유자 전용 컴퓨터의 비공개 터미널에서 홈페이지 전용 `DATABASE_URL`을 사용해 다음 명령을 실행하세요. Node.js 24와 이 저장소의 설치된 의존성이 필요합니다.

```sh
node scripts/admin-enroll.mjs --env-file /private/path/to/.env.local
```

10분 안에 로그인 화면의 **패스키 등록**에서 표시된 일회용 등록권을 입력하고 본인 기기에서 승인하세요. 등록권을 다시 발급하면 먼저 발급한 미사용 등록권은 만료됩니다. 기존 기기를 분실했다면 같은 명령 끝에 `--replace`를 붙이세요. 새 패스키를 성공적으로 등록하는 순간 기존 패스키와 모든 기존 세션이 해지됩니다. 홈페이지 DB 쓰기 권한은 관리자 등록 권한이기도 합니다.

Vercel 런타임 로그에서 `cv_admin_verification_failures`(10분 내 5·20·100회)와 `cv_admin_rate_limit_reached`(요청 한도 도달)를 확인할 수 있습니다. 로그에는 등록권, IP 주소, 키, 세션을 기록하지 않습니다.
