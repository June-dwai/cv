# 개인 홈페이지 운영 소스

[홈페이지](https://junhokang.com/ko)에서 현재 제공하는 버전은 GitHub [Production 배포 기록](https://github.com/June-dwai/cv/deployments/Production)에서 최근 성공한 커밋을 열어 확인할 수 있습니다.

1. `release`에서 작업 브랜치를 만들고 수정본을 GitHub에 올립니다.
2. 커밋의 Vercel 미리보기에서 변경한 화면과 한국어·영어 페이지를 확인합니다.
3. 검증한 변경을 `release`에 반영하면 Vercel이 lint와 프로덕션 빌드를 실행합니다. 성공한 배포에 운영 도메인을 연결합니다.

배포 후 `/ko`, `/en`, `/ko/news`, CV PDF가 열리는지 확인합니다. `/admin/news`에 로그인 없이 접근하면 `/admin/login`으로 이동해야 합니다. 이전 버전 복구는 `release`에서 문제 커밋을 되돌려 같은 절차로 배포합니다.
