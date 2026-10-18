# Firestore Emulator Golden Recording (SU3)

이 디렉터리는 Supabase 통일 W1 단계에서 Firestore 에뮬레이터의 실제 동작을 녹화한 정답(`golden.json`)을 보관합니다.

## 녹화 명령 (단일 포그라운드 실행)

에뮬레이터를 백그라운드로 띄워두지 않고, Firebase CLI의 `emulators:exec` 명령을 통해 포그라운드에서 한 번에 기동·실행·종료합니다:

```bash
cd customer-home
firebase emulators:exec --only firestore --project demo-coway-golden "node scripts/db/golden/record.mjs"
```

> **주의**:
> - 운영 Firestore 접속은 엄격히 차단됩니다(`demo-` 접두사 필수, `FIRESTORE_EMULATOR_HOST` 미설정 시 즉시 에러 발생).
> - 동일한 명령을 여러 번 실행해도 결과 파일(`golden.json`)은 diff 0 (완전 일치)이어야 합니다.

## 검증 명령 (에뮬레이터 없이 오프라인 검사)

```bash
cd customer-home
node -e "const g=require('./scripts/db/golden/golden.json');if(!Array.isArray(g.scenarios)||g.scenarios.length<25)throw 'few';for(const s of g.scenarios){if(!s.name||!('result' in s))throw s.name}console.log(g.scenarios.length)"
npx vitest run scripts/db/golden
npx tsc --noEmit
```

## 언제 다시 녹화하는가?

- 단순 어댑터(`fs.docs`) API 범위를 확장할 때만 다시 녹화합니다.
- 기존 코드가 바뀌거나 일반적인 기능 개발 시에는 이 파일을 임의로 갱신하지 않습니다.
- 참고: 우리 어댑터는 SPEC §4 대로 500 상한을 스스로 건다, 골든은 Firestore 실제 동작 기록.
