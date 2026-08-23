# Gates: touch-target-audit (Root)

Scope: leaf-1.1(customer-home)/leaf-1.2(partners-recruiting)가 모두 VERIFIED된 뒤
각 프로젝트 전체 통합 빌드로 회귀가 없는지 최종 확인.

- [x] G1: customer-home 타입체크 통과
  CHECK: cd customer-home && npx tsc --noEmit && echo TSC_OK
  EXPECT: TSC_OK
  CWD: .
  EVIDENCE: exit=0; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\cs376\안티그래비티\코웨이; path=8f43df7dca4a/57 entries; output=TSC_OK | npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

- [x] G2: customer-home 프로덕션 빌드 통과
  CHECK: cd customer-home && npm run build
  EXPECT: built in
  CWD: .
  EVIDENCE: exit=0; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\cs376\안티그래비티\코웨이; path=8f43df7dca4a/57 entries; output=dist\index.js  181.8kb | Done in 21ms

- [x] G3: partners-recruiting 타입체크 통과
  CHECK: cd partners-recruiting && npx tsc --noEmit && echo TSC_OK
  EXPECT: TSC_OK
  CWD: .
  EVIDENCE: exit=0; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\cs376\안티그래비티\코웨이; path=8f43df7dca4a/57 entries; output=TSC_OK | npm warn Unknown project config "node-linker". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

- [x] G4: partners-recruiting 프로덕션 빌드 통과
  CHECK: cd partners-recruiting && npm run build
  EXPECT: built in
  CWD: .
  EVIDENCE: exit=0; shell=C:\WINDOWS\system32\cmd.exe; cwd=C:\Users\cs376\안티그래비티\코웨이; path=8f43df7dca4a/57 entries; output=dist\index.js  39.1kb | Done in 14ms
