# 개인 홈페이지 운영 소스

[운영 중인 Git 소스 열기](https://junhokang.com/version). 홈페이지를 제공하는 배포가 자신의 커밋으로 연결합니다. 이전 버전의 커밋과 상태는 [GitHub Production 배포 기록](https://api.github.com/repos/June-dwai/cv/deployments?environment=Production)에서 확인할 수 있습니다.

1. `release`에서 작업 브랜치를 만들고 수정본을 GitHub에 올립니다.
2. 커밋의 Vercel 미리보기에서 변경한 화면과 한국어·영어 페이지를 확인합니다.
3. 검증한 변경을 `release`에 반영하면 Vercel이 lint와 프로덕션 빌드를 실행합니다. 성공한 배포에 운영 도메인을 연결합니다.

배포 후 `/ko`, `/en`, `/ko/news`, CV PDF가 열리는지 확인합니다. `/admin/news`에 로그인 없이 접근하면 `/admin/login`으로 이동해야 합니다. 이전 버전 복구는 `release`에서 문제 커밋을 되돌려 같은 절차로 배포합니다.

미리보기는 Vercel 인증 뒤에서 공개 페이지의 디자인을 확인하는 용도입니다. Neon과 Blob 연결에서 Preview 환경을 제외하며, 관리 화면과 쓰기 API는 `403`을 반환합니다. 미리보기 소식 목록은 DB 없이 비어 있습니다. 프로젝트의 Preview에 데이터베이스·Blob·관리자 자격이 설정되면 빌드가 중단됩니다.
